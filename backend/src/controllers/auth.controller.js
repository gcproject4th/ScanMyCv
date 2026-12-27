import crypto from "crypto";
import ApiError from "../utils/ApiError.js";
import { signToken, getCookieOptions } from "../utils/jwt.js";
import { ENV } from "../config/ENV.js";
import User from "../models/user.model.js";
import Resume from "../models/Resume.js";
import ResumeVersion from "../models/ResumeVersion.js";
import Analysis from "../models/Analysis.js";
import {
  getGoogleAuthUrl,
  getGoogleUserFromCode,
  getGitHubAuthUrl,
  getGitHubUserFromCode,
} from "../services/oauthService.js";

const OAUTH_STATE_COOKIE = "arr_oauth_state";
const OAUTH_STATE_TTL_MS = 5 * 60 * 1000;
const OAUTH_CODE_TTL_MS = 60 * 1000;
const MAX_OAUTH_CODES = 500;
const oauthExchangeCodes = new Map();

function getOAuthStateCookieOptions() {
  return {
    httpOnly: true,
    secure: ENV.isProd,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: OAUTH_STATE_TTL_MS,
  };
}

function createOAuthStateCookie(res) {
  const state = crypto.randomBytes(24).toString("hex");
  res.cookie(OAUTH_STATE_COOKIE, state, getOAuthStateCookieOptions());
  return state;
}

function verifyOAuthStateCookie(req, res) {
  const cookieState = req.cookies?.[OAUTH_STATE_COOKIE];
  const queryState = typeof req.query?.state === "string" ? req.query.state : "";
  res.clearCookie(OAUTH_STATE_COOKIE, {
    httpOnly: true,
    secure: ENV.isProd,
    sameSite: "lax",
    path: "/api/auth",
  });

  if (!cookieState || !queryState || cookieState.length !== queryState.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(cookieState), Buffer.from(queryState));
}

function issueOAuthExchangeCode(userId) {
  const now = Date.now();
  for (const [key, entry] of oauthExchangeCodes.entries()) {
    if (entry.expiresAt <= now) {
      oauthExchangeCodes.delete(key);
    }
  }
  while (oauthExchangeCodes.size >= MAX_OAUTH_CODES) {
    const oldestKey = oauthExchangeCodes.keys().next().value;
    if (!oldestKey) break;
    oauthExchangeCodes.delete(oldestKey);
  }
  const code = crypto.randomBytes(32).toString("hex");
  oauthExchangeCodes.set(code, { userId: userId.toString(), expiresAt: now + OAUTH_CODE_TTL_MS });
  return code;
}

function issueSession(res, user, rememberMe = false) {
  const token = signToken(user._id, rememberMe);
  res.cookie(ENV.cookieName, token, getCookieOptions(rememberMe));
  return token;
}

async function handleOAuthUser({ provider, providerId, email, name, avatar }) {
  // 1. Check if user already exists by providerId
  const providerQuery =
    provider === "google" ? { googleId: providerId } : { githubId: providerId };
  let user = await User.findOne(providerQuery);

  if (!user) {
    // 2. Check if user exists by email (safe account linking)
    user = await User.findOne({ email });
    if (user) {
      if (provider === "google") user.googleId = providerId;
      if (provider === "github") user.githubId = providerId;
      if (!user.avatar && avatar) user.avatar = avatar;
      await user.save();
    } else {
      // 3. New user signup via OAuth
      user = new User({
        name,
        email,
        avatar: avatar || "",
        authProvider: provider,
        googleId: provider === "google" ? providerId : undefined,
        githubId: provider === "github" ? providerId : undefined,
      });
      await user.save();
    }
  } else {
    // User already exists with this provider ID; keep avatar up to date
    let modified = false;
    if (avatar && user.avatar !== avatar) {
      user.avatar = avatar;
      modified = true;
    }
    if (name && !user.name) {
      user.name = name;
      modified = true;
    }
    if (modified) {
      await user.save();
    }
  }

  return user;
}

const register = async (req, res) => {
  const { name, email, password } = req.body;
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw ApiError.conflict("Email already in use");
  }

  const passwordHash = await User.hashPassword(password);
  const user = new User({ name, email, password: passwordHash, authProvider: "local" });
  await user.save();
  const token = issueSession(res, user);
  const userObj = user.toJSON();
  res.status(201).json({ user: { ...userObj, hasPassword: true }, token });
};

const login = async (req, res) => {
  const { email, password, rememberMe = false } = req.body;
  const user = await User.findOne({ email }).select("+password");

  if (!user) {
    throw ApiError.unauthorized("Invalid email or password");
  }

  // If user signed up via OAuth without a local password
  if (!user.password) {
    throw ApiError.unauthorized(
      `This account uses ${user.authProvider === "google" ? "Google" : user.authProvider === "github" ? "GitHub" : "OAuth"} sign-in. Please continue with your provider.`
    );
  }

  if (!(await user.comparePassword(password))) {
    throw ApiError.unauthorized("Invalid email or password");
  }

  const token = issueSession(res, user, Boolean(rememberMe));
  const userObj = user.toJSON();
  res.status(200).json({ user: { ...userObj, hasPassword: true }, token });
};

const logout = async (req, res) => {
  res.clearCookie(ENV.cookieName, {
    httpOnly: true,
    secure: ENV.isProd,
    sameSite: ENV.isProd ? "none" : "Lax",
    path: "/",
  });
  res.status(200).json({ message: "Logged out successfully" });
};

const getCurrentUser = async (req, res) => {
  let hasPassword = Boolean(req.user?.hasPassword);
  if (req.user?._id) {
    try {
      const withSecret = await User.findById(req.user._id).select("+password").lean();
      if (withSecret) {
        hasPassword = Boolean(withSecret.password);
      }
    } catch {
      hasPassword = req.user.authProvider === "local";
    }
  }
  const userObj = typeof req.user?.toJSON === "function" ? req.user.toJSON() : { ...req.user };
  res.status(200).json({ user: { ...userObj, hasPassword } });
};

const updateProfile = async (req, res) => {
  const { name, avatar } = req.body;
  if (name) req.user.name = name;
  if (avatar !== undefined) req.user.avatar = avatar;
  await req.user.save();
  res.status(200).json({ user: req.user });
};

const updatePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select("+password");
  if (!user) {
    throw ApiError.notFound("User not found");
  }

  // If user has no local password yet (OAuth signup), allow setting an initial one
  if (!user.password) {
    user.password = await User.hashPassword(newPassword);
    user.passwordChangedAt = new Date();
    await user.save();
    const token = issueSession(res, user);
    return res.status(200).json({ message: "Password set successfully", token });
  }

  if (!currentPassword || !(await user.comparePassword(currentPassword))) {
    throw ApiError.unauthorized("Current password is incorrect");
  }

  user.password = await User.hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  await user.save();
  const token = issueSession(res, user);
  res.status(200).json({ message: "Password updated successfully", token });
};

const deleteAccount = async (req, res) => {
  const userId = req.user._id;
  await Promise.all([
    Analysis.deleteMany({ userId }),
    ResumeVersion.deleteMany({
      resumeId: { $in: await Resume.find({ userId }).distinct("_id") },
    }),
    Resume.deleteMany({ userId }),
    User.deleteOne({ _id: userId }),
  ]);

  res.clearCookie(ENV.cookieName, {
    httpOnly: true,
    secure: ENV.isProd,
    sameSite: ENV.isProd ? "none" : "Lax",
    path: "/",
  });
  res.status(200).json({ ok: true, message: "Account deleted permanently" });
};

// --- Google OAuth Handlers ---
const googleAuthRedirect = (req, res) => {
  const state = createOAuthStateCookie(res);
  const url = getGoogleAuthUrl(state);
  res.redirect(url);
};

const googleAuthCallback = async (req, res) => {
  if (!verifyOAuthStateCookie(req, res)) {
    return res.redirect(
      `${ENV.clientUrl}/login?error=${encodeURIComponent("Invalid or expired Google sign-in session. Please try again.")}`
    );
  }

  const { code, error } = req.query;
  if (error || !code) {
    return res.redirect(
      `${ENV.clientUrl}/login?error=${encodeURIComponent(error || "Google login cancelled")}`
    );
  }

  try {
    const profile = await getGoogleUserFromCode(code);
    const user = await handleOAuthUser({
      provider: "google",
      providerId: profile.providerId,
      email: profile.email,
      name: profile.name,
      avatar: profile.avatar,
    });

    issueSession(res, user);
    const exchangeCode = issueOAuthExchangeCode(user._id);
    return res.redirect(`${ENV.clientUrl}/auth/callback?code=${encodeURIComponent(exchangeCode)}`);
  } catch (err) {
    console.error("Google OAuth error:", err);
    return res.redirect(
      `${ENV.clientUrl}/login?error=${encodeURIComponent(err.message || "Failed to sign in with Google")}`
    );
  }
};

// --- GitHub OAuth Handlers ---
const githubAuthRedirect = (req, res) => {
  const state = createOAuthStateCookie(res);
  const url = getGitHubAuthUrl(state);
  res.redirect(url);
};

const githubAuthCallback = async (req, res) => {
  if (!verifyOAuthStateCookie(req, res)) {
    return res.redirect(
      `${ENV.clientUrl}/login?error=${encodeURIComponent("Invalid or expired GitHub sign-in session. Please try again.")}`
    );
  }

  const { code, error, error_description } = req.query;
  if (error || !code) {
    return res.redirect(
      `${ENV.clientUrl}/login?error=${encodeURIComponent(error_description || error || "GitHub login cancelled")}`
    );
  }

  try {
    const profile = await getGitHubUserFromCode(code);
    const user = await handleOAuthUser({
      provider: "github",
      providerId: profile.providerId,
      email: profile.email,
      name: profile.name,
      avatar: profile.avatar,
    });

    issueSession(res, user);
    const exchangeCode = issueOAuthExchangeCode(user._id);
    return res.redirect(`${ENV.clientUrl}/auth/callback?code=${encodeURIComponent(exchangeCode)}`);
  } catch (err) {
    console.error("GitHub OAuth error:", err);
    return res.redirect(
      `${ENV.clientUrl}/login?error=${encodeURIComponent(err.message || "Failed to sign in with GitHub")}`
    );
  }
};

const exchangeOAuthCode = async (req, res) => {
  const { code } = req.body;
  const entry = oauthExchangeCodes.get(code);
  oauthExchangeCodes.delete(code);

  if (!entry || entry.expiresAt <= Date.now()) {
    throw ApiError.unauthorized("Invalid or expired sign-in exchange code");
  }

  const user = await User.findById(entry.userId).select("+password");
  if (!user) {
    throw ApiError.unauthorized("User not found");
  }

  const hasPassword = Boolean(user.password);
  const token = issueSession(res, user);
  res.status(200).json({ user: { ...user.toJSON(), hasPassword }, token });
};

export {
  register,
  login,
  logout,
  getCurrentUser,
  updateProfile,
  updatePassword,
  deleteAccount,
  googleAuthRedirect,
  googleAuthCallback,
  githubAuthRedirect,
  githubAuthCallback,
  exchangeOAuthCode,
};
