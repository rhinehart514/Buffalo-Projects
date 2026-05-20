import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { getBuilder } from "@/services/acceleratorService";
import { createProgram, listPrograms } from "@/services/programService";
import {
  PROGRAM_CATEGORIES,
  ProgramDraftSchema,
  type ProgramCategory,
} from "@/types/program";
import { logger } from "@/utils/logger";

// ── GET — public list ────────────────────────────────────────────────

export async function GET(request: Request) {
  const url = new URL(request.url);
  const placeSlug = url.searchParams.get("place") ?? undefined;
  const categoryParam = url.searchParams.get("category");
  const upcomingOnly = url.searchParams.get("upcoming") === "true";
  const limitParam = Number(url.searchParams.get("limit") ?? "60");
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? limitParam : 60;

  let category: ProgramCategory | undefined;
  if (
    categoryParam &&
    (PROGRAM_CATEGORIES as readonly string[]).includes(categoryParam)
  ) {
    category = categoryParam as ProgramCategory;
  }

  try {
    const programs = await listPrograms({
      placeSlug,
      category,
      limit,
      upcomingOnly,
    });
    return NextResponse.json(
      { programs },
      {
        headers: {
          // Short edge cache — agents reading this often is fine.
          "Cache-Control": "public, max-age=30, s-maxage=60",
        },
      },
    );
  } catch (err) {
    logger.error("Error listing programs:", err);
    return NextResponse.json(
      { error: "Failed to list programs" },
      { status: 500 },
    );
  }
}

// ── POST — auth-only create ─────────────────────────────────────────

export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = ProgramDraftSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid program draft", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const builder = await getBuilder(decoded.uid);
    const program = await createProgram(parsed.data, {
      uid: decoded.uid,
      handle: builder?.handle ?? null,
    });
    return NextResponse.json({ program }, { status: 201 });
  } catch (err) {
    logger.error("Error creating program:", err);
    return NextResponse.json(
      { error: "Failed to create program" },
      { status: 500 },
    );
  }
}
