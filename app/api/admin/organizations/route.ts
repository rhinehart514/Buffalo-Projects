import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/;
const VALID_ORG_TYPES = [
  "employer",
  "university",
  "nonprofit",
  "government",
  "accelerator",
  "other",
];

export async function GET(request: Request) {
  const decoded = await requireRole(request, "admin");
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const status = searchParams.get("status") ?? "active";

  const baseRef = adminDb.collection("organizations");

  const snap =
    type && VALID_ORG_TYPES.includes(type)
      ? await baseRef
          .where("type", "==", type)
          .where("status", "==", status)
          .orderBy("createdAt", "desc")
          .limit(100)
          .get()
      : await baseRef
          .where("status", "==", status)
          .orderBy("createdAt", "desc")
          .limit(100)
          .get();

  const organizations = snap.docs.map((doc) => {
    const data = doc.data() as Record<string, unknown>;
    return {
      id: doc.id,
      ...data,
    };
  });

  return NextResponse.json({ organizations });
}

export async function POST(request: Request) {
  const decoded = await requireRole(request, "admin");
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json()) as {
    name?: string;
    slug?: string;
    type?: string;
    contactName?: string;
    contactEmail?: string;
    websiteUrl?: string;
    logoUrl?: string;
    description?: string;
    howToWork?: string;
    initialMemberUids?: string[];
  };

  if (!body.name?.trim()) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  if (!body.slug || !SLUG_REGEX.test(body.slug)) {
    return NextResponse.json(
      {
        error:
          "slug must be a valid slug (3-64 chars, lowercase alphanumeric with hyphens)",
      },
      { status: 400 },
    );
  }

  if (!body.type || !VALID_ORG_TYPES.includes(body.type)) {
    return NextResponse.json(
      { error: "type must be one of: " + VALID_ORG_TYPES.join(", ") },
      { status: 400 },
    );
  }

  const existingSnap = await adminDb
    .collection("organizations")
    .where("slug", "==", body.slug)
    .limit(1)
    .get();

  if (!existingSnap.empty) {
    return NextResponse.json(
      { error: "An organization with this slug already exists" },
      { status: 409 },
    );
  }

  const memberUids = body.initialMemberUids ?? [];

  const orgRef = adminDb.collection("organizations").doc();
  const org = {
    name: body.name.trim(),
    slug: body.slug,
    type: body.type,
    status: "active",
    contactName: body.contactName?.trim() ?? null,
    contactEmail: body.contactEmail?.toLowerCase().trim() ?? null,
    websiteUrl: body.websiteUrl ?? null,
    logoUrl: body.logoUrl ?? null,
    description: body.description?.trim() ?? null,
    howToWork: body.howToWork?.trim() ?? null,
    memberUids,
    createdAt: FieldValue.serverTimestamp(),
    createdBy: decoded.uid,
  };

  await orgRef.set(org);

  return NextResponse.json({ org: { id: orgRef.id, ...org } }, { status: 201 });
}
