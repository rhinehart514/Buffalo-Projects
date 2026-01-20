import { getCurrentUser } from "@/lib/session";
import { db } from "@/lib/db";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Badge,
  Button,
} from "@/components/ui";
import Link from "next/link";
import type {
  Tool,
  ToolSubmission,
  Course,
  CourseEnrollment,
  User,
} from "@prisma/client";
import {
  Plus,
  Wrench,
  GraduationCap,
  Users,
  FileText,
  TrendingUp,
  Clock,
  CheckCircle,
  ArrowRight,
} from "lucide-react";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const isProfessor = user.role === "professor" || user.role === "admin";

  if (isProfessor) {
    return <ProfessorDashboard userId={user.id} userName={user.name} />;
  }

  return <StudentDashboard userId={user.id} userName={user.name} />;
}

async function ProfessorDashboard({
  userId,
  userName,
}: {
  userId: string;
  userName: string;
}) {
  // Fetch stats
  const [toolsCount, coursesCount, studentsCount, recentSubmissions] =
    await Promise.all([
      db.tool.count({ where: { creatorId: userId } }),
      db.course.count({ where: { instructorId: userId } }),
      db.courseEnrollment.count({
        where: {
          course: { instructorId: userId },
        },
      }),
      db.toolSubmission.findMany({
        where: {
          tool: { creatorId: userId },
        },
        include: {
          user: { select: { name: true } },
          tool: { select: { name: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 5,
      }),
    ]);

  const recentTools = await db.tool.findMany({
    where: { creatorId: userId },
    orderBy: { updatedAt: "desc" },
    take: 4,
  });

  return (
    <div className="p-6 lg:p-8 space-y-8">
      {/* Welcome Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Welcome back, {userName.split(" ")[0]}
        </h1>
        <p className="text-gray-500 mt-1">
          Here's what's happening with your tools and courses
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Tools Created"
          value={toolsCount}
          icon={Wrench}
          href="/tools"
        />
        <StatCard
          title="Active Courses"
          value={coursesCount}
          icon={GraduationCap}
          href="/courses"
        />
        <StatCard
          title="Students"
          value={studentsCount}
          icon={Users}
          href="/students"
        />
        <StatCard
          title="Submissions"
          value={recentSubmissions.length}
          icon={FileText}
          trend="+12% this week"
        />
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Link href="/tools/new">
              <Button
                variant="outline"
                className="w-full justify-start h-auto py-4"
              >
                <Plus className="w-5 h-5 mr-2 text-green-600" />
                <div className="text-left">
                  <p className="font-medium">Create Tool</p>
                  <p className="text-xs text-gray-500">
                    Build a new teaching tool
                  </p>
                </div>
              </Button>
            </Link>
            <Link href="/tools/new?type=canvas">
              <Button
                variant="outline"
                className="w-full justify-start h-auto py-4"
              >
                <TrendingUp className="w-5 h-5 mr-2 text-blue-600" />
                <div className="text-left">
                  <p className="font-medium">Canvas Tool</p>
                  <p className="text-xs text-gray-500">BMC or custom canvas</p>
                </div>
              </Button>
            </Link>
            <Link href="/tools/new?type=calculator">
              <Button
                variant="outline"
                className="w-full justify-start h-auto py-4"
              >
                <FileText className="w-5 h-5 mr-2 text-purple-600" />
                <div className="text-left">
                  <p className="font-medium">Calculator</p>
                  <p className="text-xs text-gray-500">
                    TAM/SAM/SOM, Unit Economics
                  </p>
                </div>
              </Button>
            </Link>
            <Link href="/courses/new">
              <Button
                variant="outline"
                className="w-full justify-start h-auto py-4"
              >
                <GraduationCap className="w-5 h-5 mr-2 text-amber-600" />
                <div className="text-left">
                  <p className="font-medium">New Course</p>
                  <p className="text-xs text-gray-500">Set up a course</p>
                </div>
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Tools */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Your Tools</CardTitle>
            <Link href="/tools">
              <Button variant="ghost" size="sm">
                View All
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {recentTools.length === 0 ? (
              <div className="text-center py-8">
                <Wrench className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                <p className="text-sm text-gray-500">No tools yet</p>
                <Link href="/tools/new">
                  <Button variant="link" size="sm">
                    Create your first tool
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {recentTools.map((tool) => (
                  <Link
                    key={tool.id}
                    href={`/tools/${tool.id}`}
                    className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                        <Wrench className="w-5 h-5 text-gray-600" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{tool.name}</p>
                        <p className="text-xs text-gray-500 capitalize">
                          {tool.type}
                        </p>
                      </div>
                    </div>
                    <Badge variant={tool.isPublished ? "success" : "secondary"}>
                      {tool.isPublished ? "Published" : "Draft"}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Submissions */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Recent Submissions</CardTitle>
            <Link href="/submissions">
              <Button variant="ghost" size="sm">
                View All
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {recentSubmissions.length === 0 ? (
              <div className="text-center py-8">
                <FileText className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                <p className="text-sm text-gray-500">No submissions yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentSubmissions.map((submission) => (
                  <div
                    key={submission.id}
                    className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50"
                  >
                    <div>
                      <p className="font-medium text-gray-900">
                        {submission.user.name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {submission.tool.name}
                      </p>
                    </div>
                    <Badge
                      variant={
                        submission.status === "submitted"
                          ? "warning"
                          : submission.status === "graded"
                            ? "success"
                            : "secondary"
                      }
                    >
                      {submission.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

async function StudentDashboard({
  userId,
  userName,
}: {
  userId: string;
  userName: string;
}) {
  // Get student's enrollments and assignments
  const enrollments = await db.courseEnrollment.findMany({
    where: { userId },
    include: {
      course: {
        include: {
          tools: {
            where: { isPublished: true },
            take: 3,
          },
          instructor: {
            select: { name: true },
          },
        },
      },
    },
  });

  const submissions = await db.toolSubmission.findMany({
    where: { userId },
    include: {
      tool: { select: { id: true, name: true, type: true } },
      grades: true,
    },
    orderBy: { updatedAt: "desc" },
    take: 5,
  });

  const pendingCount = submissions.filter((s) => s.status === "draft").length;
  const submittedCount = submissions.filter(
    (s) => s.status === "submitted",
  ).length;
  const gradedCount = submissions.filter((s) => s.status === "graded").length;

  return (
    <div className="p-6 lg:p-8 space-y-8">
      {/* Welcome */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Welcome, {userName.split(" ")[0]}
        </h1>
        <p className="text-gray-500 mt-1">
          Track your progress and complete your assignments
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          title="In Progress"
          value={pendingCount}
          icon={Clock}
          iconColor="text-amber-600"
        />
        <StatCard
          title="Submitted"
          value={submittedCount}
          icon={FileText}
          iconColor="text-blue-600"
        />
        <StatCard
          title="Graded"
          value={gradedCount}
          icon={CheckCircle}
          iconColor="text-green-600"
        />
      </div>

      {/* Enrolled Courses */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Your Courses
        </h2>
        {enrollments.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center">
              <GraduationCap className="w-10 h-10 text-gray-400 mx-auto mb-3" />
              <p className="text-gray-500">
                You're not enrolled in any courses yet
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {enrollments.map(({ course }) => (
              <Card key={course.id} hover>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <Badge variant="outline" className="mb-2">
                        {course.code}
                      </Badge>
                      <h3 className="font-semibold text-gray-900">
                        {course.name}
                      </h3>
                      <p className="text-sm text-gray-500">
                        Prof. {course.instructor.name}
                      </p>
                    </div>
                  </div>

                  {course.tools.length > 0 && (
                    <div className="mt-4 pt-4 border-t">
                      <p className="text-xs font-medium text-gray-500 mb-2">
                        Available Tools
                      </p>
                      <div className="space-y-2">
                        {course.tools.map((tool) => (
                          <Link
                            key={tool.id}
                            href={`/student/tool/${tool.id}`}
                            className="flex items-center gap-2 text-sm text-gray-700 hover:text-gray-900"
                          >
                            <Wrench className="w-4 h-4" />
                            {tool.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Recent Work */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your Recent Work</CardTitle>
        </CardHeader>
        <CardContent>
          {submissions.length === 0 ? (
            <div className="text-center py-6">
              <FileText className="w-8 h-8 text-gray-400 mx-auto mb-2" />
              <p className="text-sm text-gray-500">No submissions yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {submissions.map((submission) => (
                <Link
                  key={submission.id}
                  href={`/student/tool/${submission.tool.id}`}
                  className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                      <Wrench className="w-5 h-5 text-gray-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">
                        {submission.tool.name}
                      </p>
                      <p className="text-xs text-gray-500 capitalize">
                        {submission.tool.type}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {submission.grades.length > 0 && (
                      <span className="text-sm font-medium text-gray-900">
                        {submission.grades[0].totalScore}pts
                      </span>
                    )}
                    <Badge
                      variant={
                        submission.status === "graded"
                          ? "success"
                          : submission.status === "submitted"
                            ? "warning"
                            : "secondary"
                      }
                    >
                      {submission.status}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon: Icon,
  href,
  trend,
  iconColor = "text-gray-600",
}: {
  title: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
  trend?: string;
  iconColor?: string;
}) {
  const content = (
    <Card
      className={href ? "hover:shadow-md transition-shadow cursor-pointer" : ""}
    >
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-gray-500">{title}</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
            {trend && <p className="text-xs text-green-600 mt-1">{trend}</p>}
          </div>
          <div className={`p-2 rounded-lg bg-gray-100 ${iconColor}`}>
            <Icon className="w-5 h-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );

  if (href) {
    return <Link href={href}>{content}</Link>;
  }

  return content;
}
