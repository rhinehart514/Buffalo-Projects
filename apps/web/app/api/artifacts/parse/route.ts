import { NextResponse } from "next/server";

import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { parseArtifact } from "@/services/artifactParserService";
import { logger } from "@/utils/logger";

/**
 * POST /api/artifacts/parse
 * Body: { input: string }
 * Returns a structured ParsedArtifact descriptor.
 * No auth required — caller controls what they submit.
 */
export async function POST(request: Request) {
  const limited = await enforce(
    "api.artifact-parse-public",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (
    !body ||
    typeof body !== "object" ||
    !("input" in body) ||
    typeof (body as Record<string, unknown>)["input"] !== "string"
  ) {
    return NextResponse.json(
      { error: "Missing required field: input (string)" },
      { status: 400 },
    );
  }

  const input = ((body as Record<string, unknown>)["input"] as string).trim();

  if (!input) {
    return NextResponse.json(
      { error: "input must not be empty" },
      { status: 400 },
    );
  }

  if (input.length > 4_096) {
    return NextResponse.json(
      { error: "input exceeds maximum length of 4096 characters" },
      { status: 400 },
    );
  }

  try {
    const artifact = await parseArtifact(input);
    return NextResponse.json({ artifact });
  } catch (err) {
    logger.error("Error parsing artifact:", err);
    return NextResponse.json(
      { error: "Failed to parse artifact" },
      { status: 500 },
    );
  }
}
