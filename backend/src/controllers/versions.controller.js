import asyncHandler from "../utils/asyncHandler.js";
import Resume from "../models/Resume.js";
import ResumeVersion from "../models/ResumeVersion.js";
import { buildScoreByVersionMap, parsePagination } from "../services/activityService.js";

export const getVersionsData = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 150, maxLimit: 300 });

  // 1. Fetch user resumes
  const resumes = await Resume.find({ userId }).select("_id title").lean();
  const resumeIds = resumes.map((r) => r._id);
  const resumesMap = new Map(resumes.map((r) => [r._id.toString(), r]));

  // 2. Fetch paginated versions & total count in parallel
  const [versions, totalVersions] = await Promise.all([
    ResumeVersion.find({ resumeId: { $in: resumeIds } })
      .select(
        "_id resumeId label versionNumber sourceType createdAt latestAnalysisId parentVersionId"
      )
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ResumeVersion.countDocuments({ resumeId: { $in: resumeIds } }),
  ]);

  // 3. Map linked analyses for ATS scores
  const scoreByVersion = await buildScoreByVersionMap(versions);

  // 4. Transform versions payload
  const items = versions.map((v) => {
    const resume = resumesMap.get(v.resumeId.toString());
    return {
      id: v._id,
      label: v.label,
      versionNumber: v.versionNumber,
      sourceType: v.sourceType,
      createdAt: v.createdAt,
      score: scoreByVersion.get(v._id.toString()) ?? null,
      resumeId: v.resumeId,
      resumeTitle: resume?.title || "Resume",
      parentVersionId: v.parentVersionId,
    };
  });

  // 5. Aggregate version counts
  const totals = {
    all: items.length,
    uploads: items.filter((i) => i.sourceType === "upload").length,
    rewrites: items.filter((i) => i.sourceType === "rewrite").length,
  };

  // 6. Return response
  res.status(200).json({
    versions: items,
    totals,
    pagination: {
      page,
      limit,
      total: totalVersions,
      hasMore: skip + items.length < totalVersions,
    },
  });
});