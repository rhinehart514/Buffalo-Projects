import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import {
  updateOpportunity,
  deleteOpportunity,
} from "@/services/acceleratorService";
import type { Opportunity } from "@/types/accelerator";
import { logger } from "@/utils/logger";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = (await request.json()) as Partial<
      Omit<Opportunity, "id" | "createdAt">
    >;
    await updateOpportunity(id, body);
    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error("Error updating opportunity:", err);
    return NextResponse.json(
      { error: "Failed to update opportunity" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    await deleteOpportunity(id);
    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error("Error deleting opportunity:", err);
    return NextResponse.json(
      { error: "Failed to delete opportunity" },
      { status: 500 },
    );
  }
}
