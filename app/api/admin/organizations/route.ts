import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import {
  createOrganization,
  listOrganizations,
} from "@/services/acceleratorService";

export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const organizations = await listOrganizations();
    return NextResponse.json({ organizations });
  } catch (err) {
    console.error("Error listing organizations:", err);
    return NextResponse.json(
      { error: "Failed to list organizations" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      slug?: string;
      logoUrl?: string;
      linkedinUrl?: string;
      description?: string;
      memberUids?: string[];
    };

    if (!body.name?.trim() || !body.slug?.trim()) {
      return NextResponse.json(
        { error: "name and slug are required" },
        { status: 400 },
      );
    }

    // Validate slug format
    const slug = body.slug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "");
    if (slug.length < 2 || slug.length > 50) {
      return NextResponse.json(
        {
          error:
            "Slug must be 2-50 characters, lowercase alphanumeric and hyphens",
        },
        { status: 400 },
      );
    }

    // Validate LinkedIn URL if provided
    if (body.linkedinUrl?.trim()) {
      try {
        const url = new URL(body.linkedinUrl.trim());
        if (!url.hostname.includes("linkedin.com")) {
          return NextResponse.json(
            { error: "LinkedIn URL must be a linkedin.com URL" },
            { status: 400 },
          );
        }
      } catch (_err) {
        return NextResponse.json(
          { error: "Invalid LinkedIn URL" },
          { status: 400 },
        );
      }
    }

    const organization = await createOrganization({
      name: body.name.trim(),
      slug,
      logoUrl: body.logoUrl?.trim() || undefined,
      linkedinUrl: body.linkedinUrl?.trim() || undefined,
      description: body.description?.trim() || undefined,
      memberUids: body.memberUids ?? [],
      createdBy: admin.uid,
    });

    return NextResponse.json({ organization }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes("slug already exists")) {
      return NextResponse.json({ error: message }, { status: 409 });
    }
    console.error("Error creating organization:", err);
    return NextResponse.json(
      { error: "Failed to create organization" },
      { status: 500 },
    );
  }
}
