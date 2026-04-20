import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string; podId: string }>;
}

export async function PATCH(request: Request, { params }: Params) {
  const { chapterId, cohortId, podId } = await params;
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

  const podRef = adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("pods")
    .doc(podId);

  const podSnap = await podRef.get();
  if (!podSnap.exists) {
    return NextResponse.json({ error: "Pod not found" }, { status: 404 });
  }

  const podData = podSnap.data() as Record<string, unknown>;
  const currentMemberUids = (podData["memberUids"] ?? []) as string[];
  const builderIds = (cohortData["builderIds"] ?? []) as string[];
  const maxPodSize = ((cohortData["podSize"] as number) ?? 4) + 1;

  const body = (await request.json()) as {
    name?: string;
    leadUid?: string | null;
    addMembers?: string[];
    removeMembers?: string[];
    accountabilityPairs?: [string, string][];
  };

  const updates: Record<string, unknown> = {
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (body.name !== undefined) {
    if (!body.name.trim()) {
      return NextResponse.json(
        { error: "Pod name cannot be empty" },
        { status: 400 },
      );
    }
    updates["name"] = body.name.trim();
  }

  let newMemberUids = [...currentMemberUids];

  if (body.removeMembers && body.removeMembers.length > 0) {
    const toRemove = new Set(body.removeMembers);
    newMemberUids = newMemberUids.filter((uid) => !toRemove.has(uid));
  }

  if (body.addMembers && body.addMembers.length > 0) {
    const otherPodsSnap = await adminDb
      .collection("cohorts")
      .doc(cohortId)
      .collection("pods")
      .where("__name__", "!=", podId)
      .get();

    const membersInOtherPods = new Set<string>();
    for (const doc of otherPodsSnap.docs) {
      const data = doc.data() as Record<string, unknown>;
      const members = (data["memberUids"] ?? []) as string[];
      for (const m of members) {
        membersInOtherPods.add(m);
      }
    }

    for (const uid of body.addMembers) {
      if (!builderIds.includes(uid)) {
        return NextResponse.json(
          { error: `Builder ${uid} is not in this cohort` },
          { status: 400 },
        );
      }
      if (membersInOtherPods.has(uid)) {
        return NextResponse.json(
          { error: `Builder ${uid} is already in another pod` },
          { status: 400 },
        );
      }
      if (!newMemberUids.includes(uid)) {
        newMemberUids.push(uid);
      }
    }
  }

  if (newMemberUids.length > maxPodSize) {
    return NextResponse.json(
      { error: `Pod size cannot exceed ${maxPodSize}` },
      { status: 400 },
    );
  }

  if (newMemberUids.length === 0) {
    return NextResponse.json(
      { error: "Pod must have at least one member" },
      { status: 400 },
    );
  }

  updates["memberUids"] = newMemberUids;

  if (body.leadUid !== undefined) {
    if (body.leadUid !== null && !newMemberUids.includes(body.leadUid)) {
      return NextResponse.json(
        { error: "Pod lead must be a member of the pod" },
        { status: 400 },
      );
    }
    updates["leadUid"] = body.leadUid;
  }

  if (body.accountabilityPairs !== undefined) {
    updates["accountabilityPairs"] = body.accountabilityPairs;
  }

  const batch = adminDb.batch();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  batch.update(podRef, updates as any);

  const removedMembers = currentMemberUids.filter(
    (uid) => !newMemberUids.includes(uid),
  );
  for (const uid of removedMembers) {
    batch.update(adminDb.collection("builders").doc(uid), {
      podId: FieldValue.delete(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  const addedMembers = newMemberUids.filter(
    (uid) => !currentMemberUids.includes(uid),
  );
  for (const uid of addedMembers) {
    batch.update(adminDb.collection("builders").doc(uid), {
      podId,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  await batch.commit();

  return NextResponse.json({ success: true });
}

export async function DELETE(request: Request, { params }: Params) {
  const { chapterId, cohortId, podId } = await params;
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

  const podRef = adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("pods")
    .doc(podId);

  const podSnap = await podRef.get();
  if (!podSnap.exists) {
    return NextResponse.json({ error: "Pod not found" }, { status: 404 });
  }

  const podData = podSnap.data() as Record<string, unknown>;
  const memberUids = (podData["memberUids"] ?? []) as string[];

  const batch = adminDb.batch();

  batch.delete(podRef);

  for (const uid of memberUids) {
    batch.update(adminDb.collection("builders").doc(uid), {
      podId: FieldValue.delete(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  await batch.commit();

  return NextResponse.json({ success: true });
}
