import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ id: string }>;
}

const TokenOwner = z.object({ builderId: z.string().optional() }).passthrough();
type RevokeResponse = { error: string };

function privateJson(body: RevokeResponse, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function DELETE(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  const { id } = await params;
  const docRef = adminDb.collection("vouchTokens").doc(id);
  let docSnap;
  try {
    docSnap = await docRef.get();
  } catch {
    return privateJson({ error: "Failed to load vouch token" }, 500);
  }

  if (!docSnap.exists) {
    return privateJson({ error: "Token not found" }, 404);
  }

  const parsed = TokenOwner.safeParse(docSnap.data());
  if (!parsed.success || parsed.data.builderId !== decoded.uid) {
    return privateJson({ error: "Not authorized" }, 403);
  }

  try {
    await docRef.update({
      revokedAt: FieldValue.serverTimestamp(),
      redeemed: true,
    });
  } catch {
    return privateJson({ error: "Failed to revoke vouch token" }, 500);
  }

  return new NextResponse(null, {
    status: 204,
    headers: { "Cache-Control": "private, no-store" },
  });
}
