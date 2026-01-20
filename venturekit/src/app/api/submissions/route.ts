import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { z } from "zod";

const createSubmissionSchema = z.object({
  toolId: z.string().min(1, "Tool ID is required"),
  data: z.record(z.string(), z.unknown()),
});

const updateSubmissionSchema = z.object({
  data: z.record(z.string(), z.unknown()).optional(),
  status: z.enum(["draft", "submitted", "graded"]).optional(),
});

// GET - List submissions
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
    const toolId = searchParams.get("toolId");

    const where: Record<string, unknown> = {};

    if (user.role === "student") {
      // Students see their own submissions
      where.userId = user.id;
    } else if (toolId) {
      // Professors can see all submissions for a specific tool
      const tool = await db.tool.findUnique({
        where: { id: toolId },
        select: { creatorId: true },
      });

      if (tool?.creatorId !== user.id && user.role !== "admin") {
        return NextResponse.json(
          { success: false, error: "Not authorized" },
          { status: 403 },
        );
      }
      where.toolId = toolId;
    }

    if (toolId && user.role === "student") {
      where.toolId = toolId;
    }

    const submissions = await db.toolSubmission.findMany({
      where,
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
        tool: {
          select: { id: true, name: true, type: true },
        },
        grades: {
          include: {
            grader: {
              select: { id: true, name: true },
            },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({
      success: true,
      data: submissions,
    });
  } catch (error) {
    console.error("Failed to fetch submissions:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch submissions" },
      { status: 500 },
    );
  }
}

// POST - Create or update submission
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const body = await request.json();
    const data = createSubmissionSchema.parse(body);

    // Check if tool exists and user has access
    const tool = await db.tool.findUnique({
      where: { id: data.toolId },
      select: { id: true, courseId: true, isPublished: true },
    });

    if (!tool) {
      return NextResponse.json(
        { success: false, error: "Tool not found" },
        { status: 404 },
      );
    }

    // Check enrollment if tool is in a course
    if (tool.courseId && user.role === "student") {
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
          { success: false, error: "Not enrolled in this course" },
          { status: 403 },
        );
      }
    }

    // Upsert submission
    const submission = await db.toolSubmission.upsert({
      where: {
        toolId_userId: {
          toolId: data.toolId,
          userId: user.id,
        },
      },
      create: {
        toolId: data.toolId,
        userId: user.id,
        data: JSON.stringify(data.data),
        status: "draft",
      },
      update: {
        data: JSON.stringify(data.data),
        updatedAt: new Date(),
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
        tool: {
          select: { id: true, name: true, type: true },
        },
      },
    });

    // Create version snapshot
    await db.submissionVersion.create({
      data: {
        submissionId: submission.id,
        data: JSON.stringify(data.data),
      },
    });

    return NextResponse.json({
      success: true,
      data: submission,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues?.[0];
      return NextResponse.json(
        { success: false, error: firstError?.message || "Validation error" },
        { status: 400 },
      );
    }

    console.error("Failed to save submission:", error);
    return NextResponse.json(
      { success: false, error: "Failed to save submission" },
      { status: 500 },
    );
  }
}
