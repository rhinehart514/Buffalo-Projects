/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument */
import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import {
  listApplications,
  updateApplicationStatus,
} from "@/services/acceleratorService";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") as
      | "pending"
      | "accepted"
      | "rejected"
      | null;
    const applications = await listApplications(status ?? undefined);
    return NextResponse.json({ applications });
  } catch (err) {
    logger.error("Error listing applications:", err);
    return NextResponse.json(
      { error: "Failed to list applications" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id, status, reviewedBy, podId } = await request.json();

    if (!id || !status || !reviewedBy) {
      return NextResponse.json(
        { error: "id, status, and reviewedBy are required" },
        { status: 400 },
      );
    }

    if (status !== "accepted" && status !== "rejected") {
      return NextResponse.json(
        { error: "Status must be 'accepted' or 'rejected'" },
        { status: 400 },
      );
    }

    await updateApplicationStatus(id, status, reviewedBy, podId);
    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error("Error updating application:", err);
    return NextResponse.json(
      { error: "Failed to update application" },
      { status: 500 },
    );
  }
}
