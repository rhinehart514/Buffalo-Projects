import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ id: string }>;
}

const MAX_FIELD_LENGTH = 5000;
const MAX_EVIDENCE_LINKS = 10;
const MAX_PHOTOS = 5;
const HARD_DELETE_WINDOW_MS = 60 * 60 * 1000;

function sanitizeUrls(urls: unknown[], max: number): string[] {
  const result: string[] = [];
  if (!Array.isArray(urls)) {
    return result;
  }
  for (const raw of urls.slice(0, max)) {
    if (typeof raw !== "string") {
      continue;
    }
    try {
      const url = new URL(raw);
      if (url.protocol === "http:" || url.protocol === "https:") {
        result.push(url.href);
      }
    } catch {
      // Skip invalid
    }
  }
  return result;
}

export async function PATCH(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const docRef = adminDb
    .collection("builders")
    .doc(decoded.uid)
    .collection("milestones")
    .doc(id);

  const docSnap = await docRef.get();
  if (!docSnap.exists) {
    return NextResponse.json({ error: "Milestone not found" }, { status: 404 });
  }

  const body = (await request.json()) as {
    shipped?: string;
    learned?: string;
    next?: string;
    evidenceLinks?: unknown[];
    photoUrls?: unknown[];
  };

  const updates: Record<string, unknown> = {};

  if (body.shipped !== undefined) {
    if (body.shipped.length > MAX_FIELD_LENGTH) {
      return NextResponse.json(
        { error: "shipped exceeds max length" },
        { status: 400 },
      );
    }
    updates["shipped"] = body.shipped;
  }

  if (body.learned !== undefined) {
    if (body.learned.length > MAX_FIELD_LENGTH) {
      return NextResponse.json(
        { error: "learned exceeds max length" },
        { status: 400 },
      );
    }
    updates["learned"] = body.learned;
  }

  if (body.next !== undefined) {
    if (body.next.length > MAX_FIELD_LENGTH) {
      return NextResponse.json(
        { error: "next exceeds max length" },
        { status: 400 },
      );
    }
    updates["next"] = body.next;
  }

  if (body.evidenceLinks !== undefined) {
    updates["evidenceLinks"] = sanitizeUrls(
      body.evidenceLinks,
      MAX_EVIDENCE_LINKS,
    );
  }

  if (body.photoUrls !== undefined) {
    const photos = sanitizeUrls(body.photoUrls, MAX_PHOTOS);
    const validPhotos = photos.filter((url) =>
      url.includes(`builders/${decoded.uid}/evidence/`),
    );
    updates["photoUrls"] = validPhotos;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  const existingData = docSnap.data() as Record<string, unknown>;
  const publishedAt = existingData["publishedAt"];
  if (publishedAt) {
    updates["editedAt"] = FieldValue.serverTimestamp();
  }

  await docRef.update(updates);

  const updatedSnap = await docRef.get();
  return NextResponse.json({ milestone: { id, ...updatedSnap.data() } });
}

export async function DELETE(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const docRef = adminDb
    .collection("builders")
    .doc(decoded.uid)
    .collection("milestones")
    .doc(id);

  const docSnap = await docRef.get();
  if (!docSnap.exists) {
    return NextResponse.json({ error: "Milestone not found" }, { status: 404 });
  }

  const data = docSnap.data() as Record<string, unknown>;
  const createdAtField = data["createdAt"] as
    | { toDate?: () => Date }
    | undefined;
  const createdAt = createdAtField?.toDate?.() ?? new Date(0);
  const ageMs = Date.now() - createdAt.getTime();

  if (ageMs < HARD_DELETE_WINDOW_MS) {
    await docRef.delete();
  } else {
    await docRef.update({ deletedAt: FieldValue.serverTimestamp() });
  }

  return new NextResponse(null, { status: 204 });
}
