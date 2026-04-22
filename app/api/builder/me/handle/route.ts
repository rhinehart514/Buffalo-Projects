import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { validateHandle, suggestHandle } from "@/lib/handle";
import { getBuilder } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

const HANDLE_CHANGE_LIMIT = 3;
const HANDLE_CHANGE_WINDOW_DAYS = 30;

export async function POST(request: Request) {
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

  const body = (await request.json()) as { handle?: string };
  if (!body.handle || typeof body.handle !== "string") {
    return NextResponse.json({ error: "handle is required" }, { status: 400 });
  }

  const handle = suggestHandle(body.handle);
  const validationError = validateHandle(handle);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  if (handle === builder.handle) {
    return NextResponse.json({ handle });
  }

  const windowStart = new Date();
  windowStart.setDate(windowStart.getDate() - HANDLE_CHANGE_WINDOW_DAYS);

  const historySnap = await adminDb
    .collection("builders")
    .doc(decoded.uid)
    .collection("handleHistory")
    .where("changedAt", ">=", windowStart)
    .get();

  if (historySnap.size >= HANDLE_CHANGE_LIMIT) {
    return NextResponse.json(
      {
        error: `Handle can only be changed ${HANDLE_CHANGE_LIMIT} times per ${HANDLE_CHANGE_WINDOW_DAYS} days`,
      },
      { status: 429 },
    );
  }

  const handleIndexRef = adminDb.collection("handleIndex").doc(handle);
  const oldHandleIndexRef = builder.handle
    ? adminDb.collection("handleIndex").doc(builder.handle)
    : null;
  const builderRef = adminDb.collection("builders").doc(decoded.uid);
  const historyRef = builderRef.collection("handleHistory").doc();

  try {
    await adminDb.runTransaction(async (tx) => {
      const handleDoc = await tx.get(handleIndexRef);
      if (handleDoc.exists) {
        const data = handleDoc.data() as { uid?: string };
        if (data.uid !== decoded.uid) {
          throw new Error("HANDLE_TAKEN");
        }
      }

      tx.set(handleIndexRef, { uid: decoded.uid, claimedAt: new Date() });

      if (oldHandleIndexRef) {
        tx.delete(oldHandleIndexRef);
      }

      tx.update(builderRef, {
        handle,
        handleUpdatedAt: FieldValue.serverTimestamp(),
      });

      tx.set(historyRef, {
        oldHandle: builder.handle ?? null,
        newHandle: handle,
        changedAt: new Date(),
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message === "HANDLE_TAKEN") {
      return NextResponse.json(
        { error: "Handle is already taken" },
        { status: 409 },
      );
    }
    logger.error("Handle change transaction failed:", err);
    return NextResponse.json(
      { error: "Failed to change handle" },
      { status: 500 },
    );
  }

  return NextResponse.json({ handle });
}
