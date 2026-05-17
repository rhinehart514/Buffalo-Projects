import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { markStatus } from "@/services/evidenceSourceService";
import { capture } from "@/services/observabilityService";
import type { EvidenceSource } from "@/types/accelerator";

const PROVIDERS: ReadonlyArray<EvidenceSource["provider"]> = [
  "github",
  "square",
  "instagram",
  "substack",
  "gbp",
  "stripe",
  "shopify",
  "linkedin",
];

function isProvider(p: string): p is EvidenceSource["provider"] {
  return (PROVIDERS as readonly string[]).includes(p);
}

/**
 * POST /api/evidence/sources/:provider/disconnect
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json(
      { error: "Unauthorized", code: "AUTH_REQUIRED" },
      { status: 401 },
    );
  }
  const { provider } = await params;
  if (!isProvider(provider)) {
    return NextResponse.json(
      { error: "Unknown provider", code: "EVIDENCE_UNKNOWN_PROVIDER" },
      { status: 400 },
    );
  }
  await markStatus(decoded.uid, provider, "disconnected");
  void capture({
    event: "evidence.source.disconnected",
    distinctId: decoded.uid,
    properties: { provider, reason: "user-initiated" },
  });
  return NextResponse.json({ ok: true });
}
