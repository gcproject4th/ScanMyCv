import asyncHandler from "../utils/asyncHandler.js";
import Resume from "../models/Resume.js";
import ResumeVersion from "../models/ResumeVersion.js";
import Analysis from "../models/Analysis.js";
import { buildActivityEvents, parsePagination } from "../services/activityService.js";

export const getActivityData = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 100, maxLimit: 200 });

  // 1. Fetch user resumes
  const resumes = await Resume.find({ userId })
    .select("_id title createdAt")
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  const resumeIds = resumes.map((r) => r._id);
  const resumeMap = new Map(resumes.map((r) => [r._id.toString(), r]));

  // 2. Fetch versions and analyses in parallel with bounded limit
  const [versions, analyses] = await Promise.all([
    ResumeVersion.find({ resumeId: { $in: resumeIds } })
      .select("_id resumeId label versionNumber sourceType createdAt")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean(),
    Analysis.find({ userId })
      .select("_id resumeId versionId atsScore createdAt")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean(),
  ]);

  const allEvents = buildActivityEvents({
    resumes,
    versions,
    analyses,
    resumeMap,
    includeResumeTitle: true,
  });

  // Aggregate Totals
  const totals = {
    all: allEvents.length,
    upload: allEvents.filter((e) => e.type === "upload").length,
    rewrite: allEvents.filter((e) => e.type === "rewrite").length,
    analyze: allEvents.filter((e) => e.type === "analyze").length,
  };

  const events = allEvents.slice(skip, skip + limit);

  res.status(200).json({
    events,
    totals,
    pagination: {
      page,
      limit,
      total: allEvents.length,
      hasMore: skip + events.length < allEvents.length,
    },
  });
});