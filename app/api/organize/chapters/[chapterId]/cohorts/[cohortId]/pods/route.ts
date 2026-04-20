import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string }>;
}

interface PodInput {
  name: string;
  leadUid?: string;
  memberUids: string[];
  accountabilityPairs?: [string, string][];
}

export async function GET(request: Request, { params }: Params) {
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

  const podsSnap = await adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("pods")
    .orderBy("createdAt", "asc")
    .get();

  const pods = podsSnap.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));

  return NextResponse.json({ pods });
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

  const maxPodSize = ((cohortData["podSize"] as number) ?? 4) + 1;
  const builderIds = (cohortData["builderIds"] ?? []) as string[];

  const body = (await request.json()) as {
    pods?: PodInput[];
    applyProposalId?: string;
  };

  if (!body.pods || !Array.isArray(body.pods) || body.pods.length === 0) {
    return NextResponse.json(
      { error: "pods array is required" },
      { status: 400 },
    );
  }

  const allMemberUids = new Set<string>();
  for (const pod of body.pods) {
    if (!pod.name?.trim()) {
      return NextResponse.json(
        { error: "Each pod must have a name" },
        { status: 400 },
      );
    }

    if (!pod.memberUids || pod.memberUids.length === 0) {
      return NextResponse.json(
        { error: "Each pod must have at least one member" },
        { status: 400 },
      );
    }

    if (pod.memberUids.length > maxPodSize) {
      return NextResponse.json(
        { error: `Pod size cannot exceed ${maxPodSize}` },
        { status: 400 },
      );
    }

    for (const uid of pod.memberUids) {
      if (allMemberUids.has(uid)) {
        return NextResponse.json(
          { error: `Builder ${uid} appears in multiple pods` },
          { status: 400 },
        );
      }
      if (!builderIds.includes(uid)) {
        return NextResponse.json(
          { error: `Builder ${uid} is not in this cohort` },
          { status: 400 },
        );
      }
      allMemberUids.add(uid);
    }

    if (pod.leadUid && !pod.memberUids.includes(pod.leadUid)) {
      return NextResponse.json(
        { error: "Pod lead must be a member of the pod" },
        { status: 400 },
      );
    }
  }

  const createdPods: Array<{ id: string; name: string; memberUids: string[] }> =
    [];

  await adminDb.runTransaction(async (tx) => {
    const existingPodsSnap = await tx.get(
      adminDb.collection("cohorts").doc(cohortId).collection("pods"),
    );

    for (const existingPod of existingPodsSnap.docs) {
      tx.delete(existingPod.ref);
    }

    for (const uid of builderIds) {
      tx.update(adminDb.collection("builders").doc(uid), {
        podId: FieldValue.delete(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    for (const pod of body.pods!) {
      const podRef = adminDb
        .collection("cohorts")
        .doc(cohortId)
        .collection("pods")
        .doc();

      tx.set(podRef, {
        cohortId,
        name: pod.name.trim(),
        leadUid: pod.leadUid ?? null,
        memberUids: pod.memberUids,
        accountabilityPairs: pod.accountabilityPairs ?? [],
        createdAt: FieldValue.serverTimestamp(),
        createdBy: decoded.uid,
      });

      for (const uid of pod.memberUids) {
        tx.update(adminDb.collection("builders").doc(uid), {
          podId: podRef.id,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      createdPods.push({
        id: podRef.id,
        name: pod.name.trim(),
        memberUids: pod.memberUids,
      });
    }
  });

  return NextResponse.json({ pods: createdPods });
}
