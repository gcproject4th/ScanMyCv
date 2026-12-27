import express from "express";
import {z} from "zod";

import asyncHandler from "../utils/asyncHandler.js";
import AuthMiddleware from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import { authLimiter } from "../middleware/rateLimit.js";
import {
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
} from "../controllers/auth.controller.js";

const router = express.Router();

const isHttpUrl = (val) => {
    try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
        return false;
    }
};

const registerSchema = z.object({
    name: z.string().trim().min(1).max(80),
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(8, "Password must be at least 8 characters long").max(100, "Password must be at most 100 characters long"),
});

const loginSchema = z.object({
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(1).max(100),
    rememberMe: z.boolean().optional().default(false),
});
const profileSchema = z.object({
    name: z.string().trim().min(1).max(80).optional(),
    avatar: z
        .string()
        .trim()
        .refine(isHttpUrl, "Avatar URL must use http or https")
        .or(z.literal(""))
        .optional(),
});

const passwordSchema = z.object({
    currentPassword: z.string().min(1, "Current password is required").max(100).optional(),
    newPassword: z.string().min(8, "New password must be at least 8 characters long").max(100, "New password must be at most 100 characters long"),
});

const oauthExchangeSchema = z.object({
    code: z.string().trim().min(16).max(256),
});

router.post("/register", authLimiter, validate(registerSchema, "body"), asyncHandler(register));
router.post("/login", authLimiter, validate(loginSchema, "body"), asyncHandler(login));
router.post("/logout", asyncHandler(logout));
router.get("/me", AuthMiddleware, asyncHandler(getCurrentUser));
router.delete("/me", authLimiter, AuthMiddleware, asyncHandler(deleteAccount));
router.patch("/profile", authLimiter, AuthMiddleware, validate(profileSchema, "body"), asyncHandler(updateProfile));
router.patch("/password", authLimiter, AuthMiddleware, validate(passwordSchema), asyncHandler(updatePassword));

// OAuth Routes
router.get("/google", authLimiter, asyncHandler(googleAuthRedirect));
router.get("/google/callback", authLimiter, asyncHandler(googleAuthCallback));
router.get("/github", authLimiter, asyncHandler(githubAuthRedirect));
router.get("/github/callback", authLimiter, asyncHandler(githubAuthCallback));
router.post("/oauth/exchange", authLimiter, validate(oauthExchangeSchema, "body"), asyncHandler(exchangeOAuthCode));

export default router;