import { NextResponse } from "next/server";

import { forbidden } from "@/lib/appError";
import { enforce } from "@/lib/rateLimit";
import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";
import type { Builder } from "@/types/accelerator";
import { logger } from "@/utils/logger";

// GET /api/university/roster?school=
// Scoped by school string (exact match). If no school param, derives from the
// calling user's organizations (first org of type=university with a "school"
// field), or falls back to the user's own builder.school.
export async function GET(request: Request) {
  const decoded = await requireRole(request, "partner-university");
  if (!decoded) {
    return forbidden("Forbidden — university access required");
  }

  const rl = await enforce("api.read", decoded.uid);
  if (rl) {
    return rl;
  }

  try {
    const url = new URL(request.url);
    let school = url.searchParams.get("school");

    if (!school) {
      // Try the caller's own builder.school for scoping.
      const me = await adminDb.collection("builders").doc(decoded.uid).get();
      const meData = (me.data() ?? {}) as { school?: string };
      if (meData.school) {
        school = meData.school;
      }
    }

    if (!school) {
      return NextResponse.json(
        { error: "school query param required" },
        { status: 400 },
      );
    }

    const snap = await adminDb
      .collection("builders")
      .where("school", "==", school)
      .limit(500)
      .get();

    const builders = snap.docs.map(
      (d) => ({ uid: d.id, ...d.data() }) as Builder,
    );

    // Metrics rollup
    const total = builders.length;
    const withProjects = builders.filter((b) => b.defaultProjectId).length;
    const withAvailability = builders.filter((b) => b.availability).length;
    const withTargetRoles = builders.filter(
      (b) => (b.targetRoles ?? []).length > 0,
    ).length;
    const aiReadiness =
      total === 0
        ? 0
        : Math.round(
            (builders.filter((b) => (b.aiTools ?? []).length >= 2).length /
              total) *
              100,
          );
    const cohortMembers = builders.filter((b) => b.mode === "cohort").length;
    const profileCompletion =
      total === 0
        ? 0
        : Math.round(
            (builders.filter(
              (b) =>
                b.school &&
                b.major &&
                b.gradYear &&
                (b.targetRoles ?? []).length > 0 &&
                b.availability,
            ).length /
              total) *
              100,
          );

    const roster = builders.map((b) => ({
      uid: b.uid,
      handle: b.handle,
      name: b.name,
      major: b.major,
      gradYear: b.gradYear,
      targetRoles: b.targetRoles ?? [],
      availability: b.availability,
      mode: b.mode,
      lastActiveAt: b.lastActiveAt,
      profileComplete: Boolean(
        b.school &&
          b.major &&
          b.gradYear &&
          (b.targetRoles ?? []).length > 0 &&
          b.availability,
      ),
    }));

    return NextResponse.json({
      school,
      metrics: {
        total,
        withProjects,
        withAvailability,
        withTargetRoles,
        aiReadiness,
        cohortMembers,
        profileCompletion,
      },
      roster,
    });
  } catch (err) {
    logger.error("Error loading roster:", err);
    return NextResponse.json(
      { error: "Failed to load roster" },
      { status: 500 },
    );
  }
}
