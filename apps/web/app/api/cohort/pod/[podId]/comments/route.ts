import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getBuilder } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ podId: string }>;
}

const MAX_BODY_LEN = 2000;

function toISO(v: unknown): string | null {
  if (!v) {
    return null;
  }
  if (v instanceof Date) {
    return v.toISOString();
  }
  if (typeof v === "object" && v !== null && "toDate" in v) {
    try {
      return (v as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return null;
    }
  }
  if (typeof v === "string") {
    return v;
  }
  return null;
}

/**
 * Pods live at cohorts/{cohortId}/pods/{podId}. Look up the parent cohort
 * via collection-group query so callers don't need to pass cohortId.
 */
async function findPod(podId: string): Promise<DocumentSnapshot | null> {
  const snap = await adminDb
    .collectionGroup("pods")
    .where("__name__", "==", podId)
    .limit(1)
    .get()
    .catch(() => null);

  if (snap && !snap.empty) {
    return snap.docs[0]!;
  }

  // Fallback: search active cohorts.
  const cohortsSnap = await adminDb.collection("cohorts").get();
  for (const cohort of cohortsSnap.docs) {
    const podSnap = await adminDb
      .collection("cohorts")
      .doc(cohort.id)
      .collection("pods")
      .doc(podId)
      .get();
    if (podSnap.exists) {
      return podSnap;
    }
  }
  return null;
}

async function assertPodMembership(
  podDoc: DocumentSnapshot,
  uid: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const data = podDoc.data() as Record<string, unknown> | undefined;
  if (!data) {
    return { ok: false, status: 404, error: "Pod not found" };
  }
  const memberUids =
    (data["memberUids"] as string[] | undefined) ??
    (data["memberIds"] as string[] | undefined) ??
    [];
  if (!memberUids.includes(uid)) {
    return { ok: false, status: 403, error: "Not a member of this pod" };
  }
  // Also verify cohort membership via parent path.
  const cohortRef = podDoc.ref.parent.parent;
  if (cohortRef) {
    const cohortSnap = await cohortRef.get();
    const cohortData = cohortSnap.data() as Record<string, unknown> | undefined;
    const builderIds =
      (cohortData?.["builderIds"] as string[] | undefined) ?? [];
    if (!builderIds.includes(uid)) {
      return { ok: false, status: 403, error: "Not a member of this cohort" };
    }
  }
  return { ok: true };
}

export async function GET(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { podId } = await params;

  try {
    const podDoc = await findPod(podId);
    if (!podDoc) {
      return NextResponse.json({ error: "Pod not found" }, { status: 404 });
    }

    const member = await assertPodMembership(podDoc, decoded.uid);
    if (!member.ok) {
      return NextResponse.json(
        { error: member.error },
        { status: member.status },
      );
    }

    const snap = await podDoc.ref
      .collection("comments")
      .orderBy("createdAt", "asc")
      .get();

    const comments = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        authorId: (data["authorId"] as string) ?? "",
        authorName: (data["authorName"] as string) ?? "Builder",
        authorAvatarUrl: (data["authorAvatarUrl"] as string) ?? null,
        body: (data["body"] as string) ?? "",
        createdAt: toISO(data["createdAt"]),
        ...(data["parentId"] ? { parentId: data["parentId"] as string } : {}),
      };
    });

    return NextResponse.json(comments);
  } catch (err) {
    logger.error("Error listing pod comments:", err);
    return NextResponse.json(
      { error: "Failed to list comments" },
      { status: 500 },
    );
  }
}

interface PostBody {
  body?: string;
  parentId?: string;
}

export async function POST(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { podId } = await params;

  try {
    const builder = await getBuilder(decoded.uid);
    if (!builder) {
      return NextResponse.json(
        { error: "Builder profile not found" },
        { status: 404 },
      );
    }

    const podDoc = await findPod(podId);
    if (!podDoc) {
      return NextResponse.json({ error: "Pod not found" }, { status: 404 });
    }

    const member = await assertPodMembership(podDoc, decoded.uid);
    if (!member.ok) {
      return NextResponse.json(
        { error: member.error },
        { status: member.status },
      );
    }

    const body = (await request.json().catch(() => ({}))) as PostBody;
    const text = body.body?.trim() ?? "";
    if (text.length === 0) {
      return NextResponse.json({ error: "body is required" }, { status: 400 });
    }
    if (text.length > MAX_BODY_LEN) {
      return NextResponse.json(
        { error: `body must be ${MAX_BODY_LEN} characters or fewer` },
        { status: 400 },
      );
    }

    const now = new Date();
    const docData: Record<string, unknown> = {
      authorId: decoded.uid,
      authorName: builder.name,
      authorAvatarUrl: builder.avatarUrl ?? null,
      body: text,
      createdAt: FieldValue.serverTimestamp(),
    };
    if (body.parentId && typeof body.parentId === "string") {
      docData["parentId"] = body.parentId;
    }

    const ref = await podDoc.ref.collection("comments").add(docData);

    return NextResponse.json(
      {
        id: ref.id,
        authorId: decoded.uid,
        authorName: builder.name,
        authorAvatarUrl: builder.avatarUrl ?? null,
        body: text,
        createdAt: now.toISOString(),
        ...(body.parentId ? { parentId: body.parentId } : {}),
      },
      { status: 201 },
    );
  } catch (err) {
    logger.error("Error posting pod comment:", err);
    return NextResponse.json(
      { error: "Failed to post comment" },
      { status: 500 },
    );
  }
}
