import { NextResponse } from "next/server";

import { forbidden } from "@/lib/appError";
import { enforce } from "@/lib/rateLimit";
import { requireRole } from "@/lib/roleAuth";
import {
  getBuilderProjects,
  getVouchesForBuilder,
} from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";
import { buildProofVisibilitySummary } from "@/services/proofVisibilityService";
import { getWorkEntries } from "@/services/workEntryService";
import type { Builder } from "@/types/accelerator";
import { logger } from "@/utils/logger";

/**
 * GET /api/operator/builders
 * Browse public builders with filters. Operator-facing equivalent of employer/candidates.
 *
 * Query params:
 * - q: text search (name, handle, bio, school, skills)
 * - skills: comma-separated skill/tag filter
 * - availability: internship | full-time | freelance
 * - cohort: "1" to filter to cohort members only
 * - limit: max results (default 50, max 200)
 */
export async function GET(request: Request) {
  const decoded = await requireRole(request, "partner-employer");
  if (!decoded) {
    return forbidden("Forbidden — operator access required");
  }

  const rl = await enforce("api.read", decoded.uid);
  if (rl) {
    return rl;
  }

  try {
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    const skillsParam = url.searchParams.get("skills");
    const skills = skillsParam
      ? skillsParam.split(",").map((s) => s.trim().toLowerCase())
      : [];
    const availability = url.searchParams.get("availability");
    const cohortOnly = url.searchParams.get("cohort") === "1";
    const limit = Math.min(
      Number(url.searchParams.get("limit") ?? "50") || 50,
      200,
    );

    // Base query: public builders only
    let query = adminDb.collection("builders").where("privacy", "==", "public");

    if (availability) {
      query = query.where("availability", "==", availability);
    }
    if (cohortOnly) {
      query = query.where("mode", "==", "cohort");
    }

    // Fetch extra for in-memory filtering
    const snap = await query.limit(limit * 3).get();

    const filteredBuilders = snap.docs
      .map((d) => ({ uid: d.id, ...d.data() }) as Builder)
      .filter((b) => {
        // Skills filter (check tags + targetRoles)
        if (skills.length > 0) {
          const builderSkills = [
            ...(b.tags ?? []),
            ...(b.targetRoles ?? []),
          ].map((s) => s.toLowerCase());
          const hasSkill = skills.some((skill) =>
            builderSkills.some((bs) => bs.includes(skill)),
          );
          if (!hasSkill) {
            return false;
          }
        }

        // Text search
        if (q) {
          const hay = [
            b.name,
            b.handle,
            b.oneLiner,
            b.bio,
            b.school,
            b.major,
            ...(b.targetRoles ?? []),
            ...(b.tags ?? []),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) {
            return false;
          }
        }

        return true;
      })
      .slice(0, limit);

    const builders = await Promise.all(
      filteredBuilders.map((builder) => stripForOperator(builder)),
    );

    return NextResponse.json({ builders });
  } catch (err) {
    logger.error("Error fetching builders for operator:", err);
    return NextResponse.json(
      { error: "Failed to fetch builders" },
      { status: 500 },
    );
  }
}

async function stripForOperator(b: Builder) {
  const [projects, workEntries, vouches] = await Promise.all([
    getBuilderProjects(b.uid).catch(() => []),
    getWorkEntries(b.uid, { publicOnly: true, limit: 50 }).catch(() => []),
    getVouchesForBuilder(b.uid).catch(() => []),
  ]);
  const proofVisibility = buildProofVisibilitySummary({
    builder: b,
    projects,
    workEntries,
    vouches,
  });

  return {
    uid: b.uid,
    handle: b.handle,
    name: b.name,
    avatarUrl: b.avatarUrl,
    oneLiner: b.oneLiner,
    school: b.school,
    major: b.major,
    gradYear: b.gradYear,
    targetRoles: b.targetRoles ?? [],
    aiTools: b.aiTools ?? [],
    availability: b.availability,
    tags: b.tags ?? [],
    mode: b.mode,
    cohort: b.cohort,
    githubUsername: b.githubUsername,
    projectCount: proofVisibility.projectCount,
    updateCount: proofVisibility.updateCount,
    vouchCount: proofVisibility.vouchCount,
    readinessLabel: proofVisibility.readinessLabel,
    featuredReason: proofVisibility.featuredReason,
  };
}
