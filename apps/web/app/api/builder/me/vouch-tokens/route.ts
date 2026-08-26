import { FieldValue } from "firebase-admin/firestore";
import { nanoid } from "nanoid";
import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import { createVouch } from "@/services/domainService";
import { adminDb } from "@/services/firebaseAdmin";
import { getProject } from "@/services/projectService";
import { getSiteUrl } from "@/utils/env";

const DEFAULT_EXPIRY_DAYS = 30;
const MAX_EXPIRY_DAYS = 90;
const VouchTokenRequest = z
  .object({
    note: z.string().trim().max(200).optional(),
    projectId: z.string().trim().min(1).optional(),
    expiresInDays: z.number().int().min(1).max(MAX_EXPIRY_DAYS).optional(),
  })
  .strict();
type FirestoreTimestampValue = { toDate: () => Date };
const FirestoreTimestamp = z.custom<FirestoreTimestampValue>(() => true);
const StoredVouchToken = z.object({
  builderId: z.string(),
  token: z.string().optional(),
  projectId: z.string().optional(),
  note: z.string().optional(),
  createdAt: FirestoreTimestamp.optional(),
  expiresAt: FirestoreTimestamp.optional(),
  redeemedAt: FirestoreTimestamp.optional(),
  redeemed: z.boolean().optional(),
  redeemedVouchId: z.string().optional(),
});

type VouchTokenListItem = {
  id: string;
  token: string | null;
  projectId: string | null;
  note: string | null;
  createdAt: string | null;
  expiresAt: string | null;
  redeemed: boolean;
  redeemedAt: string | null;
};
type VouchTokenWrite = {
  token: string;
  builderId: string;
  projectId?: string;
  vouchId: string;
  createdAt: ReturnType<typeof FieldValue.serverTimestamp>;
  expiresAt: Date;
  redeemed: false;
  note?: string;
};
type VouchTokenResponse =
  | { error: string }
  | { tokens: VouchTokenListItem[] }
  | { token: string; url: string; expiresAt: string };

function privateJson(body: VouchTokenResponse, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

function toIso(value: FirestoreTimestampValue | undefined): string | null {
  try {
    const date = value?.toDate();
    return date !== undefined && !Number.isNaN(date.getTime())
      ? date.toISOString()
      : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const decoded = (await verifyAuth(request)) ?? (await verifyApiKey(request));
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  let snap;
  try {
    snap = await adminDb
      .collection("vouchTokens")
      .where("builderId", "==", decoded.uid)
      .orderBy("createdAt", "desc")
      .limit(50)
      .get();
  } catch {
    return privateJson({ error: "Failed to load vouch tokens" }, 500);
  }

  const tokens = snap.docs.flatMap((d): VouchTokenListItem[] => {
    // SAFETY: Firestore document data is narrowed to the fields read below;
    // malformed scalar values are omitted or rendered as null.
    const parsed = StoredVouchToken.safeParse(d.data());
    if (!parsed.success || parsed.data.builderId !== decoded.uid) {
      return [];
    }
    const data = parsed.data;
    return [
      {
        id: d.id,
        token: data.token ?? null,
        projectId: data.projectId ?? null,
        note: data.note ?? null,
        createdAt: toIso(data.createdAt),
        expiresAt: toIso(data.expiresAt),
        redeemed: data.redeemed === true || Boolean(data.redeemedVouchId),
        redeemedAt: toIso(data.redeemedAt),
      },
    ];
  });

  return privateJson({ tokens });
}

export async function POST(request: Request) {
  const decoded = (await verifyAuth(request)) ?? (await verifyApiKey(request));
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  const raw = (await request.json().catch(() => null)) as unknown;
  const parsed = VouchTokenRequest.safeParse(raw);
  if (!parsed.success) {
    return privateJson({ error: "Invalid vouch token request" }, 400);
  }
  const body = parsed.data;

  const projectId = body.projectId;
  if (projectId) {
    let project;
    try {
      project = await getProject(decoded.uid, projectId);
    } catch {
      return privateJson({ error: "Failed to load project" }, 500);
    }
    if (!project) {
      return privateJson({ error: "Project not found" }, 404);
    }
  }

  const expiresInDays = body.expiresInDays ?? DEFAULT_EXPIRY_DAYS;

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + expiresInDays);

  let vouch;
  try {
    vouch = await createVouch(decoded.uid, projectId);
  } catch {
    return privateJson({ error: "Failed to create vouch token" }, 500);
  }
  const token = vouch.token || nanoid(21);

  const payload: VouchTokenWrite = {
    token,
    builderId: decoded.uid,
    vouchId: vouch.id,
    createdAt: FieldValue.serverTimestamp(),
    expiresAt,
    redeemed: false,
  };

  if (projectId) {
    payload.projectId = projectId;
  }

  if (body.note) {
    payload.note = body.note;
  }

  try {
    await adminDb.collection("vouchTokens").doc(token).set(payload);
  } catch {
    return privateJson({ error: "Failed to save vouch token" }, 500);
  }

  const url = `${getSiteUrl()}/vouch/${token}`;

  return privateJson({ token, url, expiresAt: expiresAt.toISOString() }, 201);
}
