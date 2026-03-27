import { NextResponse } from "next/server";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import {
  createOrganization,
  getOrganizationBySlug,
} from "@/services/acceleratorService";
import type { OrgType } from "@/types/accelerator";

const VALID_ORG_TYPES: OrgType[] = [
  "accelerator",
  "vc",
  "employer",
  "nonprofit",
  "community",
  "government",
];

function generateSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      type?: string;
      contactName?: string;
      contactEmail?: string;
      websiteUrl?: string;
      linkedinUrl?: string;
      description?: string;
      howToWork?: string;
    };

    const {
      name,
      type,
      contactName,
      contactEmail,
      websiteUrl,
      linkedinUrl,
      description,
      howToWork,
    } = body;

    // Required fields
    if (!name?.trim()) {
      return NextResponse.json(
        { error: "Organization name is required" },
        { status: 400 },
      );
    }
    if (!type || !VALID_ORG_TYPES.includes(type as OrgType)) {
      return NextResponse.json(
        {
          error: `Type is required. Must be one of: ${VALID_ORG_TYPES.join(", ")}`,
        },
        { status: 400 },
      );
    }
    if (!contactName?.trim()) {
      return NextResponse.json(
        { error: "Contact name is required" },
        { status: 400 },
      );
    }
    if (!contactEmail?.trim() || !contactEmail.includes("@")) {
      return NextResponse.json(
        { error: "A valid contact email is required" },
        { status: 400 },
      );
    }

    // Validate optional URLs
    if (websiteUrl?.trim()) {
      try {
        const url = new URL(websiteUrl.trim());
        if (url.protocol !== "http:" && url.protocol !== "https:") {
          return NextResponse.json(
            { error: "Website URL must use http or https" },
            { status: 400 },
          );
        }
      } catch (_err) {
        return NextResponse.json(
          { error: "Invalid website URL" },
          { status: 400 },
        );
      }
    }

    if (linkedinUrl?.trim()) {
      try {
        const url = new URL(linkedinUrl.trim());
        if (!url.hostname.includes("linkedin.com")) {
          return NextResponse.json(
            { error: "LinkedIn URL must be a linkedin.com link" },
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

    // Generate slug, handle collisions
    let slug = generateSlug(name);
    const existing = await getOrganizationBySlug(slug);
    if (existing) {
      const suffix = Math.random().toString(36).substring(2, 6);
      slug = `${slug}-${suffix}`;
    }

    const org = await createOrganization({
      name: name.trim(),
      slug,
      type: type as OrgType,
      contactName: contactName.trim(),
      contactEmail: contactEmail.trim(),
      websiteUrl: websiteUrl?.trim() || undefined,
      linkedinUrl: linkedinUrl?.trim() || undefined,
      description: description?.trim() || undefined,
      howToWork: howToWork?.trim() || undefined,
      status: "pending",
      memberUids: [],
      createdBy: "self-serve",
    });

    return NextResponse.json({ id: org.id, slug: org.slug }, { status: 201 });
  } catch (err) {
    console.error("Error creating organization request:", err);
    return NextResponse.json(
      { error: "Failed to submit request" },
      { status: 500 },
    );
  }
}
