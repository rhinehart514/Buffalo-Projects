import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ orgId: string }>;
}

export async function GET(request: Request, { params }: Params) {
  const { orgId } = await params;

  const decoded = await requireRole(request, "partner-employer", {
    organizationId: orgId,
  });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const searchesSnap = await adminDb
    .collection("organizations")
    .doc(orgId)
    .collection("savedSearches")
    .orderBy("createdAt", "desc")
    .get();

  const searches = searchesSnap.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));

  return NextResponse.json({ searches });
}

export async function POST(request: Request, { params }: Params) {
  const { orgId } = await params;

  const decoded = await requireRole(request, "partner-employer", {
    organizationId: orgId,
  });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json()) as {
    name?: string;
    filters?: {
      q?: string;
      school?: string;
      track?: string;
      minVouches?: number;
    };
  };

  if (!body.name?.trim()) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  const searchRef = adminDb
    .collection("organizations")
    .doc(orgId)
    .collection("savedSearches")
    .doc();

  await searchRef.set({
    name: body.name.trim(),
    filters: body.filters ?? {},
    createdAt: FieldValue.serverTimestamp(),
    createdBy: decoded.uid,
  });

  return NextResponse.json(
    { search: { id: searchRef.id, name: body.name.trim() } },
    { status: 201 },
  );
}
