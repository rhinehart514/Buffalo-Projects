import type { firestore } from "firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";
import type {
  Builder,
  Cohort,
  CohortStatus,
  Pod,
  Week,
} from "@/types/accelerator";

const POD_NAMES = [
  "Alpha",
  "Beta",
  "Gamma",
  "Delta",
  "Epsilon",
  "Zeta",
  "Eta",
  "Theta",
];

const MAX_POD_SIZE = 6;

const VALID_TRACKS = ["builder", "operator"] as const;
type Track = (typeof VALID_TRACKS)[number];

const JOINABLE_STATUSES: CohortStatus[] = ["upcoming", "active"];

/**
 * POST /api/cohorts/[id]/join
 * Authenticated builder joins a cohort directly -- no application gate.
 * Body: { track: "builder" | "operator" }
 *
 * Uses a Firestore transaction to atomically:
 *   1. Verify the cohort is joinable
 *   2. Check the builder isn't already in a cohort
 *   3. Find or create a pod with room
 *   4. Update builder + pod in one write
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: cohortId } = await params;

  // Validate body
  let body: { track?: unknown };
  try {
    body = (await request.json()) as { track?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { track } = body;
  if (
    !track ||
    typeof track !== "string" ||
    !VALID_TRACKS.includes(track as Track)
  ) {
    return NextResponse.json(
      { error: "track must be 'builder' or 'operator'" },
      { status: 400 },
    );
  }

  try {
    const result = await adminDb.runTransaction(async (tx) => {
      // 1. Verify cohort exists and is joinable
      const cohortRef = adminDb.collection("cohorts").doc(cohortId);
      const cohortSnap = await tx.get(cohortRef);
      if (!cohortSnap.exists) {
        throw new TransactionError("Cohort not found", 404);
      }
      const cohort = { id: cohortSnap.id, ...cohortSnap.data() } as Cohort;
      if (!JOINABLE_STATUSES.includes(cohort.status)) {
        throw new TransactionError(
          `This cohort is ${cohort.status} and not accepting new members`,
          409,
        );
      }

      // 2. Check builder state
      const builderRef = adminDb.collection("builders").doc(decoded.uid);
      const builderSnap = await tx.get(builderRef);

      if (builderSnap.exists) {
        const existing = builderSnap.data() as Partial<Builder>;
        if (existing.mode === "cohort" && existing.cohortId) {
          throw new TransactionError("You are already in a cohort", 409);
        }
      }

      // 3. Find a pod with room, or create one
      const podsSnap = await tx.get(
        adminDb.collection("pods").where("cohortId", "==", cohortId),
      );

      let targetPod: { ref: firestore.DocumentReference; data: Pod } | null =
        null;

      for (const doc of podsSnap.docs) {
        const pod = { id: doc.id, ...doc.data() } as Pod;
        if ((pod.memberIds?.length ?? 0) < MAX_POD_SIZE) {
          targetPod = { ref: doc.ref, data: pod };
          break;
        }
      }

      if (!targetPod) {
        // Create a new pod -- name based on how many exist
        const nameIndex = podsSnap.size % POD_NAMES.length;
        const podName = `Pod ${POD_NAMES[nameIndex]}`;
        const newPodRef = adminDb.collection("pods").doc();
        const newPodData: Omit<Pod, "id"> = {
          name: podName,
          leadId: decoded.uid,
          memberIds: [],
          cohortId,
          cohort: cohort.slug,
          createdAt: new Date(),
        };
        tx.set(newPodRef, {
          ...newPodData,
          createdAt: FieldValue.serverTimestamp(),
        });
        targetPod = {
          ref: newPodRef,
          data: { id: newPodRef.id, ...newPodData },
        };
      }

      // 4. Update pod: add builder to memberIds
      tx.update(targetPod.ref, {
        memberIds: FieldValue.arrayUnion(decoded.uid),
      });

      // 5. Update (or create) builder: set cohort fields
      const builderUpdates = {
        mode: "cohort" as const,
        cohortId,
        cohort: cohort.slug,
        podId: targetPod.data.id,
        currentWeek: 1 as Week,
        track: track as Track,
        lastActiveAt: FieldValue.serverTimestamp(),
      };

      if (builderSnap.exists) {
        tx.update(builderRef, builderUpdates);
      } else {
        // Builder doesn't exist yet -- create a minimal profile
        const displayName = (decoded as Record<string, unknown>)["name"] as
          | string
          | undefined;
        tx.set(builderRef, {
          name: displayName ?? decoded.email?.split("@")[0] ?? "Builder",
          handle: "",
          email: decoded.email ?? "",
          role: "builder",
          tags: [],
          projectTitle: "",
          projectDescription: "",
          profilePublic: false,
          privacy: "private",
          createdAt: FieldValue.serverTimestamp(),
          ...builderUpdates,
        });
      }

      return {
        cohortName: cohort.name,
        podId: targetPod.data.id,
        podName: targetPod.data.name,
      };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof TransactionError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Cohort join error:", err);
    return NextResponse.json(
      { error: "Failed to join cohort" },
      { status: 500 },
    );
  }
}

/** Typed error for transaction failures that map to HTTP status codes. */
class TransactionError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "TransactionError";
  }
}
