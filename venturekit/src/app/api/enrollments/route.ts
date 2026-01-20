import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser, requireProfessor } from "@/lib/session";
import { z } from "zod";

const enrollStudentSchema = z.object({
  courseId: z.string().min(1, "Course ID is required"),
  studentEmail: z.string().email("Valid email required"),
});

// GET - List enrollments for a course (professor) or my enrollments (student)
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

    if (user.role === "student") {
      // Students see their own enrollments
      const enrollments = await db.courseEnrollment.findMany({
        where: { userId: user.id },
        include: {
          course: {
            include: {
              instructor: {
                select: { id: true, name: true, avatarUrl: true },
              },
            },
          },
        },
      });

      return NextResponse.json({
        success: true,
        data: enrollments,
      });
    }

    // Professors see enrollments for their courses
    if (!courseId) {
      return NextResponse.json(
        { success: false, error: "Course ID required" },
        { status: 400 },
      );
    }

    // Verify professor owns the course
    const course = await db.course.findUnique({
      where: { id: courseId },
      select: { instructorId: true },
    });

    if (course?.instructorId !== user.id && user.role !== "admin") {
      return NextResponse.json(
        { success: false, error: "Not authorized" },
        { status: 403 },
      );
    }

    const enrollments = await db.courseEnrollment.findMany({
      where: { courseId },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: enrollments,
    });
  } catch (error) {
    console.error("Failed to fetch enrollments:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch enrollments" },
      { status: 500 },
    );
  }
}

// POST - Enroll a student (professor) or self-enroll with code (student)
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

    // Student self-enrollment with course code
    if (user.role === "student") {
      const courseCode = body.courseCode;
      if (!courseCode) {
        return NextResponse.json(
          { success: false, error: "Course code required" },
          { status: 400 },
        );
      }

      const course = await db.course.findUnique({
        where: { code: courseCode },
      });

      if (!course) {
        return NextResponse.json(
          { success: false, error: "Course not found" },
          { status: 404 },
        );
      }

      // Check if already enrolled
      const existing = await db.courseEnrollment.findUnique({
        where: {
          courseId_userId: {
            courseId: course.id,
            userId: user.id,
          },
        },
      });

      if (existing) {
        return NextResponse.json(
          { success: false, error: "Already enrolled in this course" },
          { status: 400 },
        );
      }

      const enrollment = await db.courseEnrollment.create({
        data: {
          courseId: course.id,
          userId: user.id,
        },
        include: {
          course: {
            include: {
              instructor: {
                select: { id: true, name: true, avatarUrl: true },
              },
            },
          },
        },
      });

      return NextResponse.json({
        success: true,
        data: enrollment,
      });
    }

    // Professor enrolling a student by email
    const data = enrollStudentSchema.parse(body);

    // Verify professor owns the course
    const course = await db.course.findUnique({
      where: { id: data.courseId },
      select: { instructorId: true },
    });

    if (course?.instructorId !== user.id && user.role !== "admin") {
      return NextResponse.json(
        { success: false, error: "Not authorized" },
        { status: 403 },
      );
    }

    // Find student by email
    const student = await db.user.findUnique({
      where: { email: data.studentEmail },
    });

    if (!student) {
      return NextResponse.json(
        { success: false, error: "Student not found" },
        { status: 404 },
      );
    }

    if (student.role !== "student") {
      return NextResponse.json(
        { success: false, error: "User is not a student" },
        { status: 400 },
      );
    }

    // Check if already enrolled
    const existing = await db.courseEnrollment.findUnique({
      where: {
        courseId_userId: {
          courseId: data.courseId,
          userId: student.id,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: "Student already enrolled" },
        { status: 400 },
      );
    }

    const enrollment = await db.courseEnrollment.create({
      data: {
        courseId: data.courseId,
        userId: student.id,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: enrollment,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues?.[0];
      return NextResponse.json(
        { success: false, error: firstError?.message || "Validation error" },
        { status: 400 },
      );
    }

    console.error("Failed to enroll student:", error);
    return NextResponse.json(
      { success: false, error: "Failed to enroll student" },
      { status: 500 },
    );
  }
}
