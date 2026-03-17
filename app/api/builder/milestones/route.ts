import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  getBuilder,
  getMilestones,
  submitMilestone,
} from "@/services/acceleratorService";
import type { Week } from "@/types/accelerator";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const milestones = await getMilestones(decoded.uid);
    return NextResponse.json({ milestones });
  } catch (err) {
    console.error("Error fetching milestones:", err);
    return NextResponse.json(
      { error: "Failed to fetch milestones" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builder = await getBuilder(decoded.uid);
    if (!builder) {
      return NextResponse.json(
        { error: "Builder profile not found" },
        { status: 404 },
      );
    }

    const body = (await request.json()) as {
      week?: number;
      shipped?: string;
      learned?: string;
      next?: string;
      evidenceLinks?: string[];
    };

    const { week, shipped, learned, next, evidenceLinks } = body;

    if (!week || !shipped || !learned || !next) {
      return NextResponse.json(
        { error: "week, shipped, learned, and next are required" },
        { status: 400 },
      );
    }

    if (week < 1 || week > 5) {
      return NextResponse.json(
        { error: "week must be between 1 and 5" },
        { status: 400 },
      );
    }

    const milestone = await submitMilestone({
      builderId: decoded.uid,
      podId: builder.podId,
      week: week as Week,
      shipped,
      learned,
      next,
      evidenceLinks,
    });

    return NextResponse.json({ milestone }, { status: 201 });
  } catch (err) {
    console.error("Error submitting milestone:", err);
    return NextResponse.json(
      { error: "Failed to submit milestone" },
      { status: 500 },
    );
  }
}
