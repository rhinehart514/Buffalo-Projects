import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyBuilderSubject } from "@/lib/networkAuth";
import { getBuilder, mergeBuilderScanIgnoreKeys } from "@/services/domainService";
import { logger } from "@/utils/logger";

/**
 * Builder "never" list for `buffalo scan` — candidate keys the builder has
 * chosen to never propose again. Synced from the CLI so the blocklist follows
 * them across machines. Owner-scoped: session (web) or API key (CLI/MCP).
 */

const MAX_KEYS = 500;

const bodySchema = z.object({ keys: z.array(z.string().nullable()).optional() }).passthrough();

function sanitizeKeys(input: readonly (string | null)[]): string[] {
  return [
    ...new Set(
      input
        .filter((key): key is string => key !== null)
        .map((k) => k.trim())
        .filter(Boolean),
    ),
  ].slice(0, MAX_KEYS);
}

export async function GET(request: Request) {
  const decoded =
    (await verifyBuilderSubject(request, { requireBuilder: true })) ??
    (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builder = await getBuilder(decoded.uid);
    return NextResponse.json({ keys: builder?.scanIgnoreKeys ?? [] });
  } catch (err) {
    logger.error("Error reading scan-ignore list:", err);
    return NextResponse.json(
      { error: "Failed to read scan-ignore list" },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  const decoded =
    (await verifyBuilderSubject(request, { requireBuilder: true })) ??
    (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  try {
    const incoming = sanitizeKeys(parsed.data.keys ?? []);
    const merged = await mergeBuilderScanIgnoreKeys(decoded.uid, incoming);
    return NextResponse.json({ keys: merged });
  } catch (err) {
    logger.error("Error updating scan-ignore list:", err);
    return NextResponse.json(
      { error: "Failed to update scan-ignore list" },
      { status: 500 },
    );
  }
}
