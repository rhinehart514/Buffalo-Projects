import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser, requireProfessor } from "@/lib/session";
import { z } from "zod";

const updateToolSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  instructions: z.string().optional(),
  type: z
    .enum(["canvas", "calculator", "rubric", "template", "survey", "simulator"])
    .optional(),
  schema: z.string().optional(),
  config: z.string().optional(),
  isPublished: z.boolean().optional(),
  isTemplate: z.boolean().optional(),
  courseId: z.string().nullable().optional(),
});

// GET - Get single tool
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const tool = await db.tool.findUnique({
      where: { id },
      include: {
        creator: {
          select: { id: true, name: true, avatarUrl: true },
        },
        course: {
          select: { id: true, name: true, code: true },
        },
        components: {
          orderBy: { order: "asc" },
        },
        rubric: {
          include: {
            criteria: {
              include: { levels: true },
              orderBy: { order: "asc" },
            },
          },
        },
        _count: {
          select: { submissions: true },
        },
      },
    });

    if (!tool) {
      return NextResponse.json(
        { success: false, error: "Tool not found" },
        { status: 404 },
      );
    }

    // Check access
    const isCreator = tool.creatorId === user.id;
    const isAdmin = user.role === "admin";

    if (!isCreator && !isAdmin && !tool.isPublished) {
      // Check if student is enrolled in the course
      if (tool.courseId) {
        const enrollment = await db.courseEnrollment.findUnique({
          where: {
            courseId_userId: {
              courseId: tool.courseId,
              userId: user.id,
            },
          },
        });

        if (!enrollment) {
          return NextResponse.json(
            { success: false, error: "Access denied" },
            { status: 403 },
          );
        }
      } else {
        return NextResponse.json(
          { success: false, error: "Access denied" },
          { status: 403 },
        );
      }
    }

    return NextResponse.json({
      success: true,
      data: tool,
    });
  } catch (error) {
    console.error("Failed to fetch tool:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch tool" },
      { status: 500 },
    );
  }
}

// PATCH - Update tool
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const user = await requireProfessor();
    const body = await request.json();
    const data = updateToolSchema.parse(body);

    // Check ownership
    const existingTool = await db.tool.findUnique({
      where: { id },
      select: { creatorId: true },
    });

    if (!existingTool) {
      return NextResponse.json(
        { success: false, error: "Tool not found" },
        { status: 404 },
      );
    }

    if (existingTool.creatorId !== user.id && user.role !== "admin") {
      return NextResponse.json(
        { success: false, error: "Not authorized to edit this tool" },
        { status: 403 },
      );
    }

    const tool = await db.tool.update({
      where: { id },
      data,
      include: {
        creator: {
          select: { id: true, name: true, avatarUrl: true },
        },
        course: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: tool,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues?.[0];
      return NextResponse.json(
        { success: false, error: firstError?.message || "Validation error" },
        { status: 400 },
      );
    }

    console.error("Failed to update tool:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update tool" },
      { status: 500 },
    );
  }
}

// DELETE - Delete tool
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const user = await requireProfessor();

    const existingTool = await db.tool.findUnique({
      where: { id },
      select: { creatorId: true },
    });

    if (!existingTool) {
      return NextResponse.json(
        { success: false, error: "Tool not found" },
        { status: 404 },
      );
    }

    if (existingTool.creatorId !== user.id && user.role !== "admin") {
      return NextResponse.json(
        { success: false, error: "Not authorized to delete this tool" },
        { status: 403 },
      );
    }

    await db.tool.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete tool:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete tool" },
      { status: 500 },
    );
  }
}
