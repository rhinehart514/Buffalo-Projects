import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { listBuilders, updateBuilder } from "@/services/acceleratorService";
import type { Week } from "@/types/accelerator";

export async function POST(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { cohort?: string };
    const cohort = body.cohort ?? "spring-2026";

    // List all builders in the cohort who haven't completed
    const allBuilders = await listBuilders(cohort);
    const eligible = allBuilders.filter((b) => b.status !== "completed");

    if (eligible.length === 0) {
      return NextResponse.json(
        { error: "No eligible builders to advance in this cohort", cohort },
        { status: 400 },
      );
    }

    let advancedCount = 0;
    let completedCount = 0;

    for (const builder of eligible) {
      const currentWeek = builder.currentWeek ?? 1;

      if (currentWeek >= 5) {
        // Already at week 5 — mark as completed
        await updateBuilder(builder.uid, { status: "completed" });
        completedCount++;
      } else {
        // Advance to next week
        const nextWeek = (currentWeek + 1) as Week;
        await updateBuilder(builder.uid, { currentWeek: nextWeek });
        advancedCount++;
      }
    }

    return NextResponse.json({
      cohort,
      advancedCount,
      completedCount,
      totalProcessed: eligible.length,
    });
  } catch (err) {
    console.error("Error advancing cohort:", err);
    return NextResponse.json(
      { error: "Failed to advance cohort" },
      { status: 500 },
    );
  }
}
