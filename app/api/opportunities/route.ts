import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import {
  createOpportunity,
  getBuilder,
  getMatchedOpportunities,
  getOrganizationsForUser,
} from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";
import type { Opportunity } from "@/types/accelerator";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const url = new URL(request.url);
    const page = Math.max(
      1,
      parseInt(url.searchParams.get("page") ?? "1", 10) || 1,
    );
    const limit = Math.min(
      100,
      Math.max(1, parseInt(url.searchParams.get("limit") ?? "20", 10) || 20),
    );

    const builder = await getBuilder(decoded.uid);
    const builderTags = builder?.tags ?? [];
    const githubTags = Object.keys(builder?.githubStats?.languages ?? {}).map(
      (l) => l.toLowerCase(),
    );
    const tags = [...new Set([...builderTags, ...githubTags])];
    const all = await getMatchedOpportunities(tags, builder?.seekingTypes);
    const total = all.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    const opportunities = all.slice(start, start + limit);

    return NextResponse.json({
      opportunities,
      builderTags: tags,
      total,
      page,
      totalPages,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.error("Error fetching opportunities:", message, err);

    // Surface actionable detail: missing index, permission denied, etc.
    const isFirestoreIndex = message.includes("index");
    const isPermission = message.includes("PERMISSION_DENIED");
    return NextResponse.json(
      {
        error: "Failed to fetch opportunities",
        detail: isFirestoreIndex
          ? "Firestore composite index required — check console for creation link"
          : isPermission
            ? "Firestore security rules denied the query"
            : message,
      },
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
      } catch (_err) {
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

    // Auto-link to org if the user is a member of one
    const userOrgs = await getOrganizationsForUser(decoded.uid);
    const primaryOrg = userOrgs[0]; // Use first org if member of multiple

    const opportunity = await createOpportunity({
      title: title.trim(),
      description: description.trim(),
      organization: organization?.trim() || primaryOrg?.name || "Community",
      ...(primaryOrg ? { orgId: primaryOrg.id } : {}),
      type: type as Opportunity["type"],
      tags: sanitizedTags,
      deadline: deadline?.trim() || undefined,
      link: sanitizedLink,
      addedBy: decoded.uid,
      active: true,
      // Org members' opportunities skip moderation
      status: primaryOrg ? "approved" : "pending",
      flagCount: 0,
      flaggedBy: [],
    });

    return NextResponse.json({ opportunity }, { status: 201 });
  } catch (err) {
    logger.error("Error creating opportunity:", err);
    return NextResponse.json(
      { error: "Failed to create opportunity" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { opportunityId?: string };
    const { opportunityId } = body;

    if (!opportunityId?.trim()) {
      return NextResponse.json(
        { error: "opportunityId is required" },
        { status: 400 },
      );
    }

    const ref = adminDb.collection("opportunities").doc(opportunityId);
    const snap = await ref.get();

    if (!snap.exists) {
      return NextResponse.json(
        { error: "Opportunity not found" },
        { status: 404 },
      );
    }

    const data = snap.data() as {
      flaggedBy?: string[];
      flagCount?: number;
    };
    const flaggedBy = data.flaggedBy ?? [];

    if (flaggedBy.includes(decoded.uid)) {
      return NextResponse.json(
        { error: "You have already flagged this opportunity" },
        { status: 409 },
      );
    }

    const newFlagCount = (data.flagCount ?? 0) + 1;
    const update: Record<string, unknown> = {
      flagCount: FieldValue.increment(1),
      flaggedBy: FieldValue.arrayUnion(decoded.uid),
    };

    // Auto-hide at 3 flags
    if (newFlagCount >= 3) {
      update["active"] = false;
    }

    await ref.update(update);

    return NextResponse.json({ flagged: true, flagCount: newFlagCount });
  } catch (err) {
    logger.error("Error flagging opportunity:", err);
    return NextResponse.json(
      { error: "Failed to flag opportunity" },
      { status: 500 },
    );
  }
}
