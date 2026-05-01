import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import {
  createOrganization,
  getOrganizationBySlug,
  listOrganizations,
} from "@/services/organizationService";
import type { OrgStatus, OrgType } from "@/types/accelerator";

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/;
const VALID_ORG_TYPES: OrgType[] = [
  "employer",
  "university",
  "nonprofit",
  "government",
  "accelerator",
  "vc",
  "community",
];

export async function GET(request: Request) {
  const decoded = await requireRole(request, "admin");
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") as OrgType | null;
  const status = (searchParams.get("status") ?? "active") as OrgStatus;

  const organizations = await listOrganizations({
    type: type && VALID_ORG_TYPES.includes(type) ? type : undefined,
    status,
    limit: 100,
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
    linkedinUrl?: string;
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

  if (!body.type || !VALID_ORG_TYPES.includes(body.type as OrgType)) {
    return NextResponse.json(
      { error: "type must be one of: " + VALID_ORG_TYPES.join(", ") },
      { status: 400 },
    );
  }

  const existing = await getOrganizationBySlug(body.slug);
  if (existing) {
    return NextResponse.json(
      { error: "An organization with this slug already exists" },
      { status: 409 },
    );
  }

  const org = await createOrganization({
    name: body.name,
    slug: body.slug,
    type: body.type as OrgType,
    contactName: body.contactName,
    contactEmail: body.contactEmail,
    websiteUrl: body.websiteUrl,
    linkedinUrl: body.linkedinUrl,
    logoUrl: body.logoUrl,
    description: body.description,
    howToWork: body.howToWork,
    memberUids: body.initialMemberUids,
    createdBy: decoded.uid,
  });

  return NextResponse.json({ org }, { status: 201 });
}
