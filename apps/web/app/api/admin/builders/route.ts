import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAdmin } from "@/lib/adminAuth";
import { listBuilders, createBuilder } from "@/services/domainService";
import { logger } from "@/utils/logger";

const boundedString = (max: number) => z.string().trim().min(1).max(max);
const boundedStringArray = (maxItems: number, maxItemLength: number) =>
  z.array(boundedString(maxItemLength)).max(maxItems);

const adminBuilderInputSchema = z
  .object({
    uid: boundedString(128),
    name: boundedString(120),
    email: z.string().trim().email().max(254),
    handle: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/)
      .optional(),
    track: z.enum(["builder", "operator"]),
    role: z.enum(["builder", "admin"]).optional(),
    mode: z.enum(["solo", "alumni"]).optional(),
    podId: boundedString(128).optional(),
    cohort: boundedString(120).optional(),
    tags: boundedStringArray(40, 80).optional(),
    seekingTypes: boundedStringArray(20, 80).optional(),
    schoolName: boundedString(200).optional(),
    school: z
      .enum([
        "ub",
        "buff-state",
        "canisius",
        "dyouville",
        "daemen",
        "hilbert",
        "niagara",
        "trocaire",
        "ecc",
        "bryant-stratton",
        "other",
      ])
      .optional(),
    major: boundedString(120).optional(),
    gradYear: z.number().int().min(1900).max(2200).optional(),
    targetRoles: boundedStringArray(20, 120).optional(),
    aiTools: z
      .array(
        z.enum([
          "claude",
          "chatgpt",
          "gemini",
          "copilot",
          "cursor",
          "v0",
          "replit",
          "lovable",
          "n8n",
          "zapier",
          "make",
          "other",
        ]),
      )
      .max(20)
      .optional(),
    availability: z
      .enum(["internship", "full-time", "freelance", "not-looking"])
      .optional(),
    avatarUrl: z
      .string()
      .trim()
      .url()
      .max(2048)
      .refine((value) => /^https?:\/\//i.test(value), {
        message: "avatarUrl must use http or https",
      })
      .optional(),
  })
  .strict();

export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builders = await listBuilders();
    return NextResponse.json(builders);
  } catch (err) {
    logger.error("Error listing builders:", err);
    return NextResponse.json(
      { error: "Failed to list builders" },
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
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Request body must be valid JSON" },
        { status: 400 },
      );
    }

    const parsed = adminBuilderInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid builder payload" },
        { status: 400 },
      );
    }

    const builder = await createBuilder(parsed.data);
    return NextResponse.json(builder, { status: 201 });
  } catch (err) {
    logger.error("Error creating builder:", err);
    return NextResponse.json(
      { error: "Failed to create builder" },
      { status: 500 },
    );
  }
}
