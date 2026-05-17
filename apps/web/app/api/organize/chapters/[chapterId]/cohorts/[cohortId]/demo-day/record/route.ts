import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string }>;
}

interface EmployerAttendance {
  orgId: string;
  attended: boolean;
}

interface MeetingRecord {
  builderId: string;
  employerOrgId: string;
  outcome: string;
}

export async function POST(request: Request, { params }: Params) {
  const { chapterId, cohortId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cohortSnap = await adminDb.collection("cohorts").doc(cohortId).get();
  if (!cohortSnap.exists) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  const cohortData = cohortSnap.data() as Record<string, unknown>;
  if (cohortData["chapterId"] !== chapterId) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  const demoDayRef = adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("demoDay")
    .doc("config");

  const demoDaySnap = await demoDayRef.get();
  if (!demoDaySnap.exists) {
    return NextResponse.json(
      { error: "Demo day not configured" },
      { status: 400 },
    );
  }

  const body = (await request.json()) as {
    attendanceCount?: number;
    employerAttendances?: EmployerAttendance[];
    meetings?: MeetingRecord[];
    recordingUrl?: string;
  };

  const updates: Record<string, unknown> = {
    updatedAt: FieldValue.serverTimestamp(),
    recordedBy: decoded.uid,
    recordedAt: FieldValue.serverTimestamp(),
  };

  if (body.attendanceCount !== undefined) {
    updates["attendanceCount"] = body.attendanceCount;
  }

  if (body.recordingUrl !== undefined) {
    updates["recordingUrl"] = body.recordingUrl;
  }

  if (body.employerAttendances && body.employerAttendances.length > 0) {
    const demoDayData = demoDaySnap.data() as Record<string, unknown>;
    const employerInvites = (demoDayData["employerInvites"] ?? []) as Array<{
      orgId?: string;
      email: string;
      rsvp: string;
      [key: string]: unknown;
    }>;

    const attendanceMap = new Map(
      body.employerAttendances.map((a) => [a.orgId, a.attended]),
    );

    const updatedInvites = employerInvites.map((invite) => {
      if (invite.orgId && attendanceMap.has(invite.orgId)) {
        return {
          ...invite,
          rsvp: attendanceMap.get(invite.orgId) ? "attended" : invite.rsvp,
        };
      }
      return invite;
    });

    updates["employerInvites"] = updatedInvites;
  }

  if (body.meetings && body.meetings.length > 0) {
    updates["meetings"] = body.meetings;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument
  await demoDayRef.update(updates as any);

  const demoDayData = demoDaySnap.data() as Record<string, unknown>;
  const employerInvites = (demoDayData["employerInvites"] ?? []) as Array<{
    rsvp?: string;
  }>;
  const employerAttendance = employerInvites.filter(
    (i) => i.rsvp === "attended",
  ).length;

  await adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("outcomes")
    .doc("summary")
    .set(
      {
        demoDayAttendance: body.attendanceCount ?? 0,
        employerAttendance,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

  return NextResponse.json({ success: true });
}
