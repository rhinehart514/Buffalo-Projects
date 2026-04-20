import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const { chapterId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json()) as {
    uid?: string;
    action?: "add" | "remove";
  };

  if (!body.uid || typeof body.uid !== "string") {
    return NextResponse.json({ error: "uid is required" }, { status: 400 });
  }

  if (body.action !== "add" && body.action !== "remove") {
    return NextResponse.json(
      { error: "action must be 'add' or 'remove'" },
      { status: 400 },
    );
  }

  const chapterRef = adminDb.collection("chapters").doc(chapterId);

  try {
    await adminDb.runTransaction(async (tx) => {
      const chapterSnap = await tx.get(chapterRef);
      if (!chapterSnap.exists) {
        throw new Error("CHAPTER_NOT_FOUND");
      }

      const data = chapterSnap.data() as Record<string, unknown>;
      const organizerUids = (data["organizerUids"] ?? []) as string[];

      if (body.action === "add") {
        if (organizerUids.includes(body.uid!)) {
          return;
        }
        tx.update(chapterRef, {
          organizerUids: FieldValue.arrayUnion(body.uid),
          updatedAt: FieldValue.serverTimestamp(),
        });
      } else {
        if (!organizerUids.includes(body.uid!)) {
          return;
        }
        if (organizerUids.length <= 1) {
          throw new Error("LAST_ORGANIZER");
        }
        tx.update(chapterRef, {
          organizerUids: FieldValue.arrayRemove(body.uid),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "CHAPTER_NOT_FOUND") {
        return NextResponse.json(
          { error: "Chapter not found" },
          { status: 404 },
        );
      }
      if (err.message === "LAST_ORGANIZER") {
        return NextResponse.json(
          {
            error: "Cannot remove the last organizer. Add a replacement first.",
          },
          { status: 400 },
        );
      }
    }
    throw err;
  }

  return NextResponse.json({ success: true });
}
