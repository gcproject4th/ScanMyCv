import Analysis from "../models/Analysis.js";

/**
 * Parses page/limit pagination query params cleanly with safe upper bounds.
 */
export function parsePagination(query = {}, { defaultLimit = 100, maxLimit = 200 } = {}) {
  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(Math.floor(rawLimit), maxLimit)
      : defaultLimit;
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

/**
 * Loads latest ATS scores for a set of resume versions indexed by versionId string.
 */
export async function buildScoreByVersionMap(versions = []) {
  const analysisIds = versions.map((v) => v.latestAnalysisId).filter(Boolean);
  if (!analysisIds.length) {
    return new Map();
  }

  const analyses = await Analysis.find({ _id: { $in: analysisIds } })
    .select("_id versionId atsScore createdAt")
    .lean();

  return new Map(analyses.map((a) => [a.versionId.toString(), a.atsScore]));
}

/**
 * Normalizes uploads, rewrites, and analyses into a descending timeline feed.
 */
export function buildActivityEvents({
  resumes = [],
  versions = [],
  analyses = [],
  resumeMap = new Map(),
  includeResumeTitle = false,
} = {}) {
  const events = [];

  for (const r of resumes) {
    events.push({
      id: `r-${r._id}`,
      type: "upload",
      title: `${r.title} uploaded`,
      subtitle: "Parsed and version v1 created",
      label: "V1",
      at: r.createdAt,
      resumeId: r._id,
      ...(includeResumeTitle ? { resumeTitle: r.title } : {}),
    });
  }

  for (const v of versions) {
    if (v.sourceType !== "rewrite") continue;
    const r = resumeMap.get(v.resumeId?.toString());
    events.push({
      id: `v-${v._id}`,
      type: "rewrite",
      title: `${v.label} created for ${r?.title || "resume"}`,
      subtitle: "Rewrites applied",
      label: `${v.label} created`,
      at: v.createdAt,
      resumeId: v.resumeId,
      ...(includeResumeTitle ? { resumeTitle: r?.title || "Resume" } : {}),
    });
  }

  for (const a of analyses) {
    const r = resumeMap.get(a.resumeId?.toString());
    events.push({
      id: `a-${a._id}`,
      type: "analyze",
      title: `Analysis complete on ${r?.title || "resume"}`,
      subtitle: `ATS score is ${a.atsScore} / 100`,
      label: `${a.atsScore}`,
      at: a.createdAt,
      resumeId: a.resumeId,
      ...(includeResumeTitle ? { resumeTitle: r?.title || "Resume" } : {}),
    });
  }

  return events.sort((a, b) => new Date(b.at) - new Date(a.at));
}
