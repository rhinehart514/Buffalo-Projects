import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  listEvidenceSources,
  stripTokens,
} from "@/services/evidenceSourceService";

/**
 * GET /api/evidence/sources
 * List evidence sources for the authenticated builder. Tokens stripped.
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json(
      { error: "Unauthorized", code: "AUTH_REQUIRED" },
      { status: 401 },
    );
  }
  const sources = (await listEvidenceSources(decoded.uid)).map(stripTokens);
  return NextResponse.json({ sources });
}
