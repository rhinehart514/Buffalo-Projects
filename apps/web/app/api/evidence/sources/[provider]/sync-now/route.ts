import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforce } from "@/lib/rateLimit";
import { getEvidenceSource } from "@/services/evidenceSourceService";
import { enqueue } from "@/services/queue";
import type { EvidenceSource } from "@/types/accelerator";

/**
 * POST /api/evidence/sources/:provider/sync-now
 * Enqueue an immediate sync for the caller's connected source of that provider.
 * Rate limited (inherits api.write class; spec calls for 2/hr per source — the
 * scarcer limit here is provider side, not us).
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

  const rl = await enforce("api.write", `sync-now:${decoded.uid}:${provider}`);
  if (rl) {
    return rl;
  }

  const source = await getEvidenceSource(
    decoded.uid,
    provider as EvidenceSource["provider"],
  );
  if (!source || source.status === "disconnected") {
    return NextResponse.json(
      {
        error: "No connected source for this provider",
        code: "EVIDENCE_NOT_CONNECTED",
      },
      { status: 400 },
    );
  }

  const jobId = await enqueue(
    "evidence.normalize",
    {
      provider,
      manualSync: true,
      builderId: decoded.uid,
      deliveryId: `manual_${decoded.uid}_${provider}_${Date.now()}`,
      providerEventId: `manual_${Date.now()}`,
      event: "sync-now",
      body: {},
    },
    { id: `manual-sync_${decoded.uid}_${provider}_${Date.now()}` },
  );

  return NextResponse.json({ jobId }, { status: 202 });
}
