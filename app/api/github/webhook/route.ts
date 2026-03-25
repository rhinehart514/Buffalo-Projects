import { NextResponse } from "next/server";

import { updateBuilder } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";

interface WebhookPayload {
  sender?: { login?: string };
  repository?: { html_url?: string };
  deployment_status?: { state?: string };
}

/**
 * POST /api/github/webhook
 * Receives GitHub webhook events and updates builder proof page data.
 */
export async function POST(request: Request) {
  const event = request.headers.get("x-github-event");
  if (!event) {
    return NextResponse.json(
      { error: "Missing event header" },
      { status: 400 },
    );
  }

  let payload: WebhookPayload;
  try {
    payload = (await request.json()) as WebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const senderLogin = payload.sender?.login;
  if (!senderLogin) {
    return NextResponse.json({ ok: true, skipped: "no sender" });
  }

  // Find builder by GitHub username
  const buildersSnap = await adminDb
    .collection("builders")
    .where("githubUsername", "==", senderLogin)
    .limit(1)
    .get();

  if (buildersSnap.empty) {
    return NextResponse.json({ ok: true, skipped: "builder not found" });
  }

  const builderId = buildersSnap.docs[0]!.id;

  if (event === "push") {
    const updates: Record<string, unknown> = { lastActiveAt: new Date() };
    const repoUrl = payload.repository?.html_url;
    if (repoUrl) {
      updates["githubRepoUrl"] = repoUrl;
    }
    await updateBuilder(builderId, updates);
    return NextResponse.json({ ok: true, event: "push", builder: builderId });
  }

  if (event === "deployment_status") {
    if (payload.deployment_status?.state === "success") {
      await updateBuilder(builderId, {
        lastActiveAt: new Date(),
        projectUrlStatus: "live" as const,
        projectUrlLastChecked: new Date(),
      });
    }
    return NextResponse.json({
      ok: true,
      event: "deployment_status",
      builder: builderId,
    });
  }

  return NextResponse.json({ ok: true, event, skipped: "unhandled event" });
}
