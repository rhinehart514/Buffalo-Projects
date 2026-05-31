import { FieldValue } from "firebase-admin/firestore";
import { nanoid } from "nanoid";
import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import { createVouch } from "@/services/domainService";
import { adminDb } from "@/services/firebaseAdmin";
import { getProject } from "@/services/projectService";
import { getSiteUrl } from "@/utils/env";

const DEFAULT_EXPIRY_DAYS = 30;
const MAX_EXPIRY_DAYS = 90;

export async function GET(request: Request) {
  const decoded = (await verifyAuth(request)) ?? (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const snap = await adminDb
    .collection("vouchTokens")
    .where("builderId", "==", decoded.uid)
    .orderBy("createdAt", "desc")
    .limit(50)
    .get();

  const tokens = snap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    const createdAtField = data["createdAt"] as
      | { toDate?: () => Date }
      | undefined;
    const expiresAtField = data["expiresAt"] as
      | { toDate?: () => Date }
      | undefined;
    const redeemedAtField = data["redeemedAt"] as
      | { toDate?: () => Date }
      | undefined;

    return {
      id: d.id,
      token: data["token"],
      projectId: data["projectId"] ?? null,
      note: data["note"] ?? null,
      createdAt: createdAtField?.toDate?.()?.toISOString() ?? null,
      expiresAt: expiresAtField?.toDate?.()?.toISOString() ?? null,
      redeemed: !!data["redeemedVouchId"],
      redeemedAt: redeemedAtField?.toDate?.()?.toISOString() ?? null,
    };
  });

  return NextResponse.json({ tokens });
}

export async function POST(request: Request) {
  const decoded = (await verifyAuth(request)) ?? (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as {
    note?: string;
    projectId?: string;
    expiresInDays?: number;
  };

  const projectId = body.projectId?.trim();
  if (projectId) {
    const project = await getProject(decoded.uid, projectId);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
  }

  const expiresInDays = Math.min(
    Math.max(body.expiresInDays ?? DEFAULT_EXPIRY_DAYS, 1),
    MAX_EXPIRY_DAYS,
  );

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + expiresInDays);

  const vouch = await createVouch(decoded.uid, projectId);
  const token = vouch.token || nanoid(21);

  const payload: Record<string, unknown> = {
    token,
    builderId: decoded.uid,
    ...(projectId ? { projectId } : {}),
    vouchId: vouch.id,
    createdAt: FieldValue.serverTimestamp(),
    expiresAt,
    redeemed: false,
  };

  if (body.note) {
    payload["note"] = body.note.slice(0, 200);
  }

  await adminDb.collection("vouchTokens").doc(token).set(payload);

  const url = `${getSiteUrl()}/vouch/${token}`;

  return NextResponse.json(
    { token, url, expiresAt: expiresAt.toISOString() },
    { status: 201 },
  );
}
