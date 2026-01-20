import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser, requireProfessor } from "@/lib/session";
import { z } from "zod";

const createToolSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  instructions: z.string().optional(),
  type: z.enum([
    "canvas",
    "calculator",
    "rubric",
    "template",
    "survey",
    "simulator",
  ]),
  schema: z.string(),
  config: z.string().optional(),
  courseId: z.string().optional(),
  isTemplate: z.boolean().default(false),
});

// GET - List tools
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get("courseId");
    const type = searchParams.get("type");
    const templates = searchParams.get("templates") === "true";

    const where: Record<string, unknown> = {};

    // Professors see their own tools
    if (user.role === "professor" || user.role === "admin") {
      if (!templates) {
        where.creatorId = user.id;
      }
    } else {
      // Students see published tools from their courses
      const enrollments = await db.courseEnrollment.findMany({
        where: { userId: user.id },
        select: { courseId: true },
      });
      const courseIds = enrollments.map((e) => e.courseId);
      where.courseId = { in: courseIds };
      where.isPublished = true;
    }

    if (courseId) {
      where.courseId = courseId;
    }

    if (type) {
      where.type = type;
    }

    if (templates) {
      where.isTemplate = true;
    }

    const tools = await db.tool.findMany({
      where,
      include: {
        creator: {
          select: { id: true, name: true, avatarUrl: true },
        },
        course: {
          select: { id: true, name: true, code: true },
        },
        _count: {
          select: { submissions: true },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({
      success: true,
      data: tools,
    });
  } catch (error) {
    console.error("Failed to fetch tools:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch tools" },
      { status: 500 },
    );
  }
}

// POST - Create tool
export async function POST(request: NextRequest) {
  try {
    const user = await requireProfessor();
    const body = await request.json();
    const data = createToolSchema.parse(body);

    const tool = await db.tool.create({
      data: {
        ...data,
        creatorId: user.id,
        isPublished: false,
      },
      include: {
        creator: {
          select: { id: true, name: true, avatarUrl: true },
        },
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

    if (error instanceof Error && error.message.includes("access required")) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 403 },
      );
    }

    console.error("Failed to create tool:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create tool" },
      { status: 500 },
    );
  }
}
