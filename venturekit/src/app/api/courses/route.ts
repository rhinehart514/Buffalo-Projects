import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser, requireProfessor } from "@/lib/session";
import { z } from "zod";

const createCourseSchema = z.object({
  code: z.string().min(1, "Course code is required"),
  name: z.string().min(1, "Course name is required"),
  description: z.string().optional(),
  semester: z.string().min(1, "Semester is required"),
});

// GET - List courses
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    let courses;

    if (user.role === "professor" || user.role === "admin") {
      // Professors see courses they teach
      courses = await db.course.findMany({
        where: user.role === "admin" ? {} : { instructorId: user.id },
        include: {
          instructor: {
            select: { id: true, name: true, avatarUrl: true },
          },
          _count: {
            select: { enrollments: true, tools: true },
          },
        },
        orderBy: { createdAt: "desc" },
      });
    } else {
      // Students see courses they're enrolled in
      const enrollments = await db.courseEnrollment.findMany({
        where: { userId: user.id },
        include: {
          course: {
            include: {
              instructor: {
                select: { id: true, name: true, avatarUrl: true },
              },
              _count: {
                select: { enrollments: true, tools: true },
              },
            },
          },
        },
      });
      courses = enrollments.map((e) => e.course);
    }

    return NextResponse.json({
      success: true,
      data: courses,
    });
  } catch (error) {
    console.error("Failed to fetch courses:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch courses" },
      { status: 500 },
    );
  }
}

// POST - Create course
export async function POST(request: NextRequest) {
  try {
    const user = await requireProfessor();
    const body = await request.json();
    const data = createCourseSchema.parse(body);

    // Check for duplicate code
    const existing = await db.course.findUnique({
      where: { code: data.code },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: "A course with this code already exists" },
        { status: 400 },
      );
    }

    const course = await db.course.create({
      data: {
        ...data,
        instructorId: user.id,
      },
      include: {
        instructor: {
          select: { id: true, name: true, avatarUrl: true },
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: course,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues?.[0];
      return NextResponse.json(
        { success: false, error: firstError?.message || "Validation error" },
        { status: 400 },
      );
    }

    console.error("Failed to create course:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create course" },
      { status: 500 },
    );
  }
}
