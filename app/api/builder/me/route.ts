import type { firestore } from "firebase-admin";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getBuilder } from "@/services/acceleratorService";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const builder = await getBuilder(decoded.uid);
  if (!builder) {
    return NextResponse.json({ builder: null });
  }

  return NextResponse.json({ builder });
}

/**
 * Helper to delete all documents in a collection/subcollection.
 * Uses batched writes (max 500 per batch).
 */
async function deleteCollection(
  collectionRef: firestore.CollectionReference,
): Promise<number> {
  const BATCH_SIZE = 500;
  let totalDeleted = 0;
  let snap = await collectionRef.limit(BATCH_SIZE).get();

  while (!snap.empty) {
    const batch = adminDb.batch();
    for (const doc of snap.docs) {
      batch.delete(doc.ref);
    }
    await batch.commit();
    totalDeleted += snap.docs.length;

    if (snap.docs.length < BATCH_SIZE) {
      break;
    }
    snap = await collectionRef.limit(BATCH_SIZE).get();
  }

  return totalDeleted;
}

export async function DELETE(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const builder = await getBuilder(decoded.uid);
  if (!builder) {
    return NextResponse.json(
      { error: "Builder profile not found" },
      { status: 404 },
    );
  }

  const confirmHeader = request.headers.get("X-Confirm-Delete");
  if (confirmHeader !== builder.handle) {
    return NextResponse.json(
      {
        error: "Deletion requires X-Confirm-Delete header matching your handle",
      },
      { status: 400 },
    );
  }

  const builderRef = adminDb.collection("builders").doc(decoded.uid);

  try {
    // Delete subcollections in parallel
    const [
      projectsDeleted,
      milestonesDeleted,
      workEntriesDeleted,
      evidenceDeleted,
    ] = await Promise.all([
      deleteCollection(builderRef.collection("projects")),
      deleteCollection(builderRef.collection("milestones")),
      deleteCollection(builderRef.collection("workEntries")),
      deleteCollection(builderRef.collection("evidenceSources")),
    ]);

    // Delete vouches (top-level collection with builderId field)
    // Delete both vouches FOR this builder and vouches they may have given
    const vouchesForBuilder = await adminDb
      .collection("vouches")
      .where("builderId", "==", decoded.uid)
      .get();

    let vouchesDeleted = 0;
    if (!vouchesForBuilder.empty) {
      const batch = adminDb.batch();
      for (const doc of vouchesForBuilder.docs) {
        batch.delete(doc.ref);
      }
      await batch.commit();
      vouchesDeleted = vouchesForBuilder.docs.length;
    }

    // Delete the builder document itself
    await builderRef.delete();

    // Delete Firebase Auth user
    await adminAuth.deleteUser(decoded.uid);

    logger.info("Account deleted", {
      uid: decoded.uid,
      handle: builder.handle,
      projectsDeleted,
      milestonesDeleted,
      workEntriesDeleted,
      evidenceDeleted,
      vouchesDeleted,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error("Account deletion failed", { uid: decoded.uid, error: err });
    return NextResponse.json(
      { error: "Account deletion failed. Please contact support." },
      { status: 500 },
    );
  }
}
