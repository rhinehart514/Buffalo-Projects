import { NextResponse } from "next/server";

import { forbidden } from "@/lib/appError";
import { enforce } from "@/lib/rateLimit";
import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";
import type { Builder } from "@/types/accelerator";
import { logger } from "@/utils/logger";

// GET /api/employer/candidates?q=&school=&role=&availability=&aiTool=&cohort=1&limit=50
export async function GET(request: Request) {
  const decoded = await requireRole(request, "partner-employer");
  if (!decoded) {
    return forbidden("Forbidden — employer access required");
  }

  const rl = await enforce("api.read", decoded.uid);
  if (rl) {
    return rl;
  }

  try {
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    const school = url.searchParams.get("school");
    const role = url.searchParams.get("role");
    const availability = url.searchParams.get("availability");
    const aiTool = url.searchParams.get("aiTool");
    const cohortOnly = url.searchParams.get("cohort") === "1";
    const limit = Math.min(
      Number(url.searchParams.get("limit") ?? "50") || 50,
      200,
    );

    // Always filter to public builders for employer search.
    // Additional filters narrow the set; text search runs in-memory.
    let query = adminDb.collection("builders").where("privacy", "==", "public");

    if (school) {
      query = query.where("school", "==", school);
    }
    if (availability) {
      query = query.where("availability", "==", availability);
    }
    if (cohortOnly) {
      query = query.where("mode", "==", "cohort");
    }

    const snap = await query.limit(limit * 2).get();

    const candidates = snap.docs
      .map((d) => ({ uid: d.id, ...d.data() }) as Builder)
      .filter((b) => {
        if (role && !(b.targetRoles ?? []).some((r) => r === role)) {
          return false;
        }
        if (aiTool && !(b.aiTools ?? []).includes(aiTool as never)) {
          return false;
        }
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
      .slice(0, limit)
      .map(stripForEmployer);

    return NextResponse.json({ candidates });
  } catch (err) {
    logger.error("Error searching candidates:", err);
    return NextResponse.json(
      { error: "Failed to search candidates" },
      { status: 500 },
    );
  }
}

function stripForEmployer(b: Builder) {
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
  };
}
