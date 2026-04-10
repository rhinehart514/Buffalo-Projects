import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { updateCohort, deleteCohort } from "@/services/cohortService";
import type { Cohort } from "@/types/accelerator";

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
      Omit<Cohort, "id" | "createdAt">
    > & { startDate?: string | Date; endDate?: string | Date };

    // Convert date strings to Date objects if present
    const update: Partial<Omit<Cohort, "id" | "createdAt">> = { ...body };
    if (body.startDate && typeof body.startDate === "string") {
      update.startDate = new Date(body.startDate);
    }
    if (body.endDate && typeof body.endDate === "string") {
      update.endDate = new Date(body.endDate);
    }

    await updateCohort(id, update);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Error updating cohort:", err);
    return NextResponse.json(
      { error: "Failed to update cohort" },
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
    await deleteCohort(id);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Error deleting cohort:", err);
    return NextResponse.json(
      { error: "Failed to delete cohort" },
      { status: 500 },
    );
  }
}
