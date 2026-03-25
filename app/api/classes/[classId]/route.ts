import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  getClass,
  getClassRoster,
  updateClass,
  deleteClass,
} from "@/services/classService";

interface RouteContext {
  params: Promise<{ classId: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { classId } = await context.params;
    const cls = await getClass(classId);
    if (!cls) {
      return NextResponse.json({ error: "Class not found" }, { status: 404 });
    }

    // Only the professor can view the full roster
    if (cls.professorId !== decoded.uid) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }

    const roster = await getClassRoster(classId);
    return NextResponse.json({ class: cls, roster });
  } catch (err) {
    console.error("Error fetching class:", err);
    return NextResponse.json(
      { error: "Failed to fetch class" },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request, context: RouteContext) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { classId } = await context.params;
    const cls = await getClass(classId);
    if (!cls || cls.professorId !== decoded.uid) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }

    const body = (await request.json()) as {
      name?: string;
      semester?: string;
      institution?: string;
    };

    const updates: Record<string, string> = {};
    if (body.name?.trim()) {
      updates["name"] = body.name.trim();
    }
    if (body.semester !== undefined) {
      updates["semester"] = body.semester.trim();
    }
    if (body.institution !== undefined) {
      updates["institution"] = body.institution.trim();
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ class: cls });
    }

    await updateClass(classId, updates);
    const updated = await getClass(classId);
    return NextResponse.json({ class: updated });
  } catch (err) {
    console.error("Error updating class:", err);
    return NextResponse.json(
      { error: "Failed to update class" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { classId } = await context.params;
    const cls = await getClass(classId);
    if (!cls || cls.professorId !== decoded.uid) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }

    await deleteClass(classId);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Error deleting class:", err);
    return NextResponse.json(
      { error: "Failed to delete class" },
      { status: 500 },
    );
  }
}
