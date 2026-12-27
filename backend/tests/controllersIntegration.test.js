import { describe, it, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../src/app.js";
import { ENV } from "../src/config/ENV.js";
import { signToken } from "../src/utils/jwt.js";
import User from "../src/models/user.model.js";
import Resume from "../src/models/Resume.js";
import ResumeVersion from "../src/models/ResumeVersion.js";
import Analysis from "../src/models/Analysis.js";
import { parsePagination } from "../src/services/activityService.js";

const VALID_USER_ID = "507f1f77bcf86cd799439011";
const VALID_RESUME_ID = "507f1f77bcf86cd799439012";
const VALID_VERSION_ID = "507f1f77bcf86cd799439013";

function mockChain(result) {
  return {
    select() {
      return this;
    },
    sort() {
      return this;
    },
    skip() {
      return this;
    },
    limit() {
      return this;
    },
    lean: async () => result,
    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject);
    },
  };
}

describe("Controller Security, Analytics & Lifecycle Integration", () => {
  afterEach(() => {
    mock.restoreAll();
  });

  describe("OAuth CSRF state, passwordChangedAt, and initial password setup", () => {
    it("rejects Google OAuth callback when CSRF state cookie is missing or mismatched", async () => {
      const res = await request(app).get("/api/auth/google/callback?code=abc&state=forged");

      assert.equal(res.status, 302);
      assert.match(res.headers.location, /\/login\?error=/);
      assert.match(decodeURIComponent(res.headers.location), /Invalid or expired Google sign-in session/i);
    });

    it("sets arr_oauth_state cookie and state query parameter on /api/auth/google redirect when configured", async () => {
      const prevClientId = ENV.googleClientId;
      ENV.googleClientId = "test-google-client-id";
      try {
        const res = await request(app).get("/api/auth/google");
        assert.equal(res.status, 302);
        const setCookie = res.headers["set-cookie"]?.[0] || "";
        assert.match(setCookie, /arr_oauth_state=[0-9a-f]{48}/);
        const stateMatch = setCookie.match(/arr_oauth_state=([0-9a-f]{48})/);
        assert.ok(res.headers.location.includes(`state=${stateMatch[1]}`));
      } finally {
        ENV.googleClientId = prevClientId;
      }
    });

    it("rejects tokens issued before passwordChangedAt", async () => {
      const oldIat = Math.floor(Date.now() / 1000) - 120;
      const staleToken = jwt.sign({ id: VALID_USER_ID, iat: oldIat }, ENV.jwtSecret, { expiresIn: "1d" });

      mock.method(User, "findById", async () => ({
        _id: VALID_USER_ID,
        email: "user@test.com",
        passwordChangedAt: new Date(Date.now() - 10_000),
      }));

      const res = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${staleToken}`);

      assert.equal(res.status, 401);
      assert.match(res.body.message, /Session expired after password change/i);
    });

    it("allows OAuth users without an existing local password to set one without currentPassword", async () => {
      let savedHash = null;
      let savedPasswordChangedAt = null;
      const userDoc = {
        _id: VALID_USER_ID,
        email: "oauth@test.com",
        authProvider: "google",
        password: null,
        save: async function () {
          savedHash = this.password;
          savedPasswordChangedAt = this.passwordChangedAt;
        },
      };

      mock.method(User, "findById", (id) => {
        if (id) {
          return {
            select: async () => userDoc,
            ...userDoc,
          };
        }
        return null;
      });
      mock.method(User, "hashPassword", async () => "hashed-new-password");

      const token = signToken(VALID_USER_ID);
      const res = await request(app)
        .patch("/api/auth/password")
        .set("Authorization", `Bearer ${token}`)
        .send({ newPassword: "StrongPassword123!" });

      assert.equal(res.status, 200);
      assert.equal(res.body.message, "Password set successfully");
      assert.ok(res.body.token);
      assert.equal(savedHash, "hashed-new-password");
      assert.ok(savedPasswordChangedAt instanceof Date);
    });

    it("DELETE /api/auth/me cascades user data deletion and clears cookie", async () => {
      const deleted = { analyses: false, versions: false, resumes: false, user: false };

      mock.method(User, "findById", async () => ({ _id: VALID_USER_ID, email: "del@test.com" }));
      mock.method(Resume, "find", () => ({ distinct: async () => [VALID_RESUME_ID] }));
      mock.method(Analysis, "deleteMany", async () => {
        deleted.analyses = true;
      });
      mock.method(ResumeVersion, "deleteMany", async () => {
        deleted.versions = true;
      });
      mock.method(Resume, "deleteMany", async () => {
        deleted.resumes = true;
      });
      mock.method(User, "deleteOne", async () => {
        deleted.user = true;
      });

      const token = signToken(VALID_USER_ID);
      const res = await request(app)
        .delete("/api/auth/me")
        .set("Authorization", `Bearer ${token}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.ok, true);
      assert.deepEqual(deleted, { analyses: true, versions: true, resumes: true, user: true });
    });
  });

  describe("Dashboard, Insights, Versions, History & Rewrite Controllers", () => {
    it("GET /api/dashboard, /api/insights, /api/versions, /api/history execute populated pipelines cleanly", async () => {
      const now = new Date();
      const resumeDoc = {
        _id: VALID_RESUME_ID,
        userId: VALID_USER_ID,
        title: "Staff Resume",
        latestVersionNumber: 1,
        currentVersion: VALID_VERSION_ID,
        createdAt: now,
        updatedAt: now,
      };
      const versionDoc = {
        _id: VALID_VERSION_ID,
        resumeId: VALID_RESUME_ID,
        label: "V1",
        versionNumber: 1,
        sourceType: "upload",
        latestAnalysisId: "507f1f77bcf86cd799439014",
        createdAt: now,
      };
      const analysisDoc = {
        _id: "507f1f77bcf86cd799439014",
        userId: VALID_USER_ID,
        resumeId: VALID_RESUME_ID,
        versionId: VALID_VERSION_ID,
        atsScore: 89,
        issues: [{ title: "Add metrics", severity: "medium" }],
        keywordsPresent: ["React", "Node.js"],
        keywordsMissing: ["Kubernetes"],
        createdAt: now,
      };

      mock.method(User, "findById", async () => ({ _id: VALID_USER_ID, name: "Daksh", email: "d@test.com" }));
      mock.method(Resume, "find", () => mockChain([resumeDoc]));
      mock.method(ResumeVersion, "countDocuments", async () => 1);
      mock.method(Analysis, "countDocuments", async () => 1);
      mock.method(ResumeVersion, "find", () => mockChain([versionDoc]));
      mock.method(Analysis, "find", () => mockChain([analysisDoc]));

      const token = signToken(VALID_USER_ID);

      const dashRes = await request(app).get("/api/dashboard").set("Authorization", `Bearer ${token}`);
      assert.equal(dashRes.status, 200);
      assert.equal(dashRes.body.totals.resumes, 1);
      assert.equal(dashRes.body.kpi.atsScore.value, 89);

      const insightsRes = await request(app).get("/api/insights").set("Authorization", `Bearer ${token}`);
      assert.equal(insightsRes.status, 200);
      assert.equal(insightsRes.body.empty, false);
      assert.equal(insightsRes.body.averageScore, 89);

      const versionsRes = await request(app).get("/api/versions").set("Authorization", `Bearer ${token}`);
      assert.equal(versionsRes.status, 200);
      assert.equal(versionsRes.body.totals.all, 1);
      assert.equal(versionsRes.body.versions[0].score, 89);
      assert.equal(versionsRes.body.pagination.total, 1);
      assert.equal(versionsRes.body.pagination.hasMore, false);

      const historyRes = await request(app).get("/api/history").set("Authorization", `Bearer ${token}`);
      assert.equal(historyRes.status, 200);
      assert.equal(historyRes.body.totals.all, 2);
      assert.equal(historyRes.body.pagination.total, 2);
    });

    it("POST /api/resumes/:id/rewrite reserves versionNumber atomically via findOneAndUpdate", async () => {
      const analysisId = "507f1f77bcf86cd799439014";
      const rewriteId = "507f1f77bcf86cd799439015";
      let incCalled = false;

      mock.method(User, "findById", async () => ({ _id: VALID_USER_ID, email: "d@test.com" }));
      mock.method(Resume, "findOne", async () => ({
        _id: VALID_RESUME_ID,
        userId: VALID_USER_ID,
        latestVersionNumber: 1,
        currentVersion: VALID_VERSION_ID,
      }));
      mock.method(Analysis, "findOne", async () => ({
        _id: analysisId,
        resumeId: VALID_RESUME_ID,
        versionId: VALID_VERSION_ID,
        bulletRewrites: [
          {
            _id: rewriteId,
            original: "Built APIs",
            rewritten: "Architected low-latency REST APIs reducing p99 by 38%",
          },
        ],
      }));
      mock.method(ResumeVersion, "findOne", (q) => {
        if (q?._id) {
          return Promise.resolve({
            _id: VALID_VERSION_ID,
            resumeId: VALID_RESUME_ID,
            rawText: "Built APIs for customer portal.",
            parsedSections: { experience: [{ company: "Acme", role: "SWE", bullets: ["Built APIs"] }] },
          });
        }
        return mockChain({ versionNumber: 1 });
      });
      mock.method(Resume, "updateOne", async () => ({ acknowledged: true }));
      mock.method(Resume, "findOneAndUpdate", async () => {
        incCalled = true;
        return { _id: VALID_RESUME_ID, latestVersionNumber: 2 };
      });
      mock.method(ResumeVersion, "create", async (doc) => ({
        _id: "507f1f77bcf86cd799439016",
        ...doc,
      }));

      const token = signToken(VALID_USER_ID);
      const res = await request(app)
        .post(`/api/resumes/${VALID_RESUME_ID}/rewrite`)
        .set("Authorization", `Bearer ${token}`)
        .send({ analysisId, rewriteIds: [rewriteId] });

      assert.equal(res.status, 201);
      assert.equal(incCalled, true);
      assert.equal(res.body.version.versionNumber, 2);
      assert.equal(res.body.appliedCount, 1);
    });
  });

  describe("Auth Lifecycle, Profile Validation & Resume CRUD/Pagination", () => {
    it("registers new user (201), rejects duplicate email (409), and enforces password length", async () => {
      mock.method(User, "findOne", async () => null);
      mock.method(User, "hashPassword", async () => "hashed");
      mock.method(User.prototype, "save", async function () {
        this._id = VALID_USER_ID;
      });

      const okRes = await request(app)
        .post("/api/auth/register")
        .send({ name: "Ada Lovelace", email: "ada@test.com", password: "Password123!" });
      assert.equal(okRes.status, 201);
      assert.ok(okRes.body.token);
      assert.equal(okRes.body.user.hasPassword, true);

      const shortRes = await request(app)
        .post("/api/auth/register")
        .send({ name: "Ada", email: "ada2@test.com", password: "short" });
      assert.equal(shortRes.status, 400);

      mock.method(User, "findOne", async () => ({ _id: VALID_USER_ID }));
      const dupRes = await request(app)
        .post("/api/auth/register")
        .send({ name: "Ada", email: "ada@test.com", password: "Password123!" });
      assert.equal(dupRes.status, 409);
    });

    it("handles local login success, wrong password (401), OAuth guidance, and logout", async () => {
      mock.method(User, "findOne", () => ({
        select: async () => ({
          _id: VALID_USER_ID,
          email: "oauth@test.com",
          authProvider: "github",
          password: null,
        }),
      }));

      const oauthRes = await request(app)
        .post("/api/auth/login")
        .send({ email: "oauth@test.com", password: "any" });
      assert.equal(oauthRes.status, 401);
      assert.match(oauthRes.body.message, /GitHub sign-in/i);

      mock.method(User, "findOne", () => ({
        select: async () => ({
          _id: VALID_USER_ID,
          email: "ada@test.com",
          password: "hash",
          comparePassword: async (pw) => pw === "correct-pass",
          toJSON() {
            return { _id: this._id, email: this.email };
          },
        }),
      }));

      const badRes = await request(app)
        .post("/api/auth/login")
        .send({ email: "ada@test.com", password: "wrong" });
      assert.equal(badRes.status, 401);
      assert.equal(badRes.body.message, "Invalid email or password");

      const goodRes = await request(app)
        .post("/api/auth/login")
        .send({ email: "ada@test.com", password: "correct-pass" });
      assert.equal(goodRes.status, 200);
      assert.ok(goodRes.body.token);

      const logoutRes = await request(app).post("/api/auth/logout");
      assert.equal(logoutRes.status, 200);
    });

    it("rejects unsafe javascript: avatar URLs in PATCH /api/auth/profile and accepts https URLs", async () => {
      const userDoc = {
        _id: VALID_USER_ID,
        name: "Ada",
        avatar: "",
        save: async () => {},
      };
      mock.method(User, "findById", async () => userDoc);
      const token = signToken(VALID_USER_ID);

      const xssRes = await request(app)
        .patch("/api/auth/profile")
        .set("Authorization", `Bearer ${token}`)
        .send({ avatar: "javascript:alert(1)" });
      assert.equal(xssRes.status, 400);

      const okRes = await request(app)
        .patch("/api/auth/profile")
        .set("Authorization", `Bearer ${token}`)
        .send({ name: "Ada L.", avatar: "https://example.com/avatar.png" });
      assert.equal(okRes.status, 200);
      assert.equal(okRes.body.user.name, "Ada L.");
    });

    it("returns paginated /api/resumes, diffs two versions, deletes resume, and rolls back failed sample create", async () => {
      mock.method(User, "findById", async () => ({ _id: VALID_USER_ID, email: "ada@test.com" }));
      mock.method(Resume, "find", () => mockChain([{ _id: VALID_RESUME_ID, title: "CV" }]));
      mock.method(Resume, "countDocuments", async () => 3);

      const token = signToken(VALID_USER_ID);
      const listRes = await request(app)
        .get("/api/resumes?page=2&limit=1")
        .set("Authorization", `Bearer ${token}`);
      assert.equal(listRes.status, 200);
      assert.deepEqual(listRes.body.pagination, {
        page: 2,
        limit: 1,
        total: 3,
        hasMore: true,
      });

      const v1 = { _id: VALID_VERSION_ID, label: "V1", versionNumber: 1, rawText: "Built web apps" };
      const v2 = { _id: "507f1f77bcf86cd799439014", label: "V2", versionNumber: 2, rawText: "Built scalable web apps" };
      mock.method(Resume, "findOne", async () => ({
        _id: VALID_RESUME_ID,
        userId: VALID_USER_ID,
        deleteOne: async () => {},
      }));
      mock.method(ResumeVersion, "findOne", async ({ _id }) => (_id === v1._id ? v1 : v2));

      const diffRes = await request(app)
        .get(`/api/resumes/${VALID_RESUME_ID}/diff?from=${v1._id}&to=${v2._id}&mode=words`)
        .set("Authorization", `Bearer ${token}`);
      assert.equal(diffRes.status, 200);
      assert.ok(diffRes.body.stats.added > 0);

      mock.method(ResumeVersion, "deleteMany", async () => ({ deletedCount: 2 }));
      mock.method(Analysis, "deleteMany", async () => ({ deletedCount: 1 }));
      const delRes = await request(app)
        .delete(`/api/resumes/${VALID_RESUME_ID}`)
        .set("Authorization", `Bearer ${token}`);
      assert.equal(delRes.status, 200);
      assert.equal(delRes.body.ok, true);

      let rolledBack = false;
      mock.method(Resume, "create", async () => ({ _id: VALID_RESUME_ID }));
      mock.method(ResumeVersion, "create", async () => {
        throw new Error("Simulated write failure");
      });
      mock.method(Resume, "deleteOne", async () => {
        rolledBack = true;
      });
      const sampleErrRes = await request(app)
        .post("/api/resumes/sample")
        .set("Authorization", `Bearer ${token}`);
      assert.equal(sampleErrRes.status, 500);
      assert.equal(rolledBack, true);

      assert.deepEqual(parsePagination({ page: "-5", limit: "9999" }, { maxLimit: 50 }), {
        page: 1,
        limit: 50,
        skip: 0,
      });
    });
  });
});
