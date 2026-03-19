import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import {
  createOpportunity,
  getBuilder,
  getMatchedOpportunities,
} from "@/services/acceleratorService";
import type { Opportunity } from "@/types/accelerator";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builder = await getBuilder(decoded.uid);
    const tags = builder?.tags ?? [];
    const opportunities = await getMatchedOpportunities(tags);
    return NextResponse.json({ opportunities, builderTags: tags });
  } catch (err) {
    console.error("Error fetching opportunities:", err);
    return NextResponse.json(
      { error: "Failed to fetch opportunities" },
      { status: 500 },
    );
  }
}

const VALID_TYPES: Opportunity["type"][] = [
  "internship",
  "job",
  "grant",
  "mentorship",
  "event",
  "resource",
  "collaboration",
];

export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      title?: string;
      description?: string;
      organization?: string;
      type?: string;
      tags?: string[];
      deadline?: string;
      link?: string;
    };

    const { title, description, organization, type, tags, deadline, link } =
      body;

    if (!title?.trim() || !description?.trim() || !type) {
      return NextResponse.json(
        { error: "Title, description, and type are required" },
        { status: 400 },
      );
    }

    if (title.length > 200 || description.length > 2000) {
      return NextResponse.json(
        { error: "Title max 200 chars, description max 2000 chars" },
        { status: 400 },
      );
    }

    if (!VALID_TYPES.includes(type as Opportunity["type"])) {
      return NextResponse.json(
        { error: `Invalid type. Must be one of: ${VALID_TYPES.join(", ")}` },
        { status: 400 },
      );
    }

    // Sanitize link if provided
    let sanitizedLink = "";
    if (link?.trim()) {
      try {
        const url = new URL(link.trim());
        if (url.protocol === "http:" || url.protocol === "https:") {
          sanitizedLink = url.href;
        }
      } catch {
        return NextResponse.json(
          { error: "Invalid URL for link" },
          { status: 400 },
        );
      }
    }

    // Sanitize tags
    const sanitizedTags = (tags ?? [])
      .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
      .map((t) => t.trim().toLowerCase())
      .slice(0, 10);

    const opportunity = await createOpportunity({
      title: title.trim(),
      description: description.trim(),
      organization: organization?.trim() || "Community",
      type: type as Opportunity["type"],
      tags: sanitizedTags,
      deadline: deadline?.trim() || undefined,
      link: sanitizedLink,
      addedBy: decoded.uid,
      active: true,
    });

    return NextResponse.json({ opportunity }, { status: 201 });
  } catch (err) {
    console.error("Error creating opportunity:", err);
    return NextResponse.json(
      { error: "Failed to create opportunity" },
      { status: 500 },
    );
  }
}
