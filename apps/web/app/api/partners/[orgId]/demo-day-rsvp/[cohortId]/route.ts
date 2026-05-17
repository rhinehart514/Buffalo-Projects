import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ orgId: string; cohortId: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const { orgId, cohortId } = await params;

  const decoded = await requireRole(request, "partner-employer", {
    organizationId: orgId,
  });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const orgSnap = await adminDb.collection("organizations").doc(orgId).get();
  if (!orgSnap.exists) {
    return NextResponse.json(
      { error: "Organization not found" },
      { status: 404 },
    );
  }

  const cohortSnap = await adminDb.collection("cohorts").doc(cohortId).get();
  if (!cohortSnap.exists) {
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
    response?: "yes" | "no" | "maybe";
    attendees?: number;
  };

  if (!body.response || !["yes", "no", "maybe"].includes(body.response)) {
    return NextResponse.json(
      { error: "response must be 'yes', 'no', or 'maybe'" },
      { status: 400 },
    );
  }

  const demoDayData = demoDaySnap.data() as Record<string, unknown>;
  const employerInvites = (demoDayData["employerInvites"] ?? []) as Array<
    Record<string, unknown>
  >;

  const existingIndex = employerInvites.findIndex(
    (i) => (i["orgId"] as string) === orgId,
  );

  if (existingIndex >= 0) {
    employerInvites[existingIndex] = {
      ...employerInvites[existingIndex],
      rsvp: body.response,
      attendees: body.attendees ?? 1,
      rsvpAt: new Date(),
      rsvpBy: decoded.uid,
    };
  } else {
    const orgData = orgSnap.data() as Record<string, unknown>;
    employerInvites.push({
      orgId,
      email: (orgData["contactEmail"] as string) ?? "",
      name: (orgData["name"] as string) ?? "",
      rsvp: body.response,
      attendees: body.attendees ?? 1,
      rsvpAt: new Date(),
      rsvpBy: decoded.uid,
    });
  }

  await demoDayRef.update({
    employerInvites,
    updatedAt: FieldValue.serverTimestamp(),
  });

  return NextResponse.json({ success: true });
}
