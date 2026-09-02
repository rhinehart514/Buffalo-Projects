import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import { getBuilder, patchBuilder } from "@/services/domainService";
import { logger } from "@/utils/logger";

/**
 * Builder "never" list for `buffalo scan` — candidate keys the builder has
 * chosen to never propose again. Synced from the CLI so the blocklist follows
 * them across machines. Owner-scoped: session (web) or API key (CLI/MCP).
 */

const MAX_KEYS = 500;

function sanitizeKeys(input: unknown): string[] {
  if (!Array.isArray(input)) {
    return [];
  }
  return [
    ...new Set(
      input
        .filter((k): k is string => typeof k === "string")
        .map((k) => k.trim())
        .filter(Boolean),
    ),
  ].slice(0, MAX_KEYS);
}

export async function GET(request: Request) {
  const decoded =
    (await verifyAuth(request, { requireBuilder: true })) ??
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
    (await verifyAuth(request, { requireBuilder: true })) ??
    (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { keys?: unknown };
    const incoming = sanitizeKeys(body.keys);

    const builder = await getBuilder(decoded.uid);
    const merged = sanitizeKeys([
      ...(builder?.scanIgnoreKeys ?? []),
      ...incoming,
    ]);

    await patchBuilder(decoded.uid, { scanIgnoreKeys: merged });
    return NextResponse.json({ keys: merged });
  } catch (err) {
    logger.error("Error updating scan-ignore list:", err);
    return NextResponse.json(
      { error: "Failed to update scan-ignore list" },
      { status: 500 },
    );
  }
}
