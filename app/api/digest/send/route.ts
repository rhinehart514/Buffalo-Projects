import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { generateDigestEmail } from "@/lib/digestEmail";
import type { DigestData } from "@/lib/digestEmail";
import { adminDb } from "@/services/firebaseAdmin";
import { isEmailConfigured, getEmailConfig, getSiteUrl } from "@/utils/env";

/**
 * POST /api/digest/send — Generate and send (or log) weekly digest emails
 *
 * Auth: admin token OR x-api-key header matching DIGEST_API_KEY env var.
 * Fetches digest data, queries all builders, generates personalized HTML, sends or logs.
 */
export async function POST(request: Request) {
  const authorized = await authorizeRequest(request);
  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Fetch digest data from the GET endpoint logic
    const digestResponse = await fetch(
      new URL("/api/digest", request.url).toString(),
      {
        headers: buildInternalHeaders(request),
      },
    );

    if (!digestResponse.ok) {
      const detail = await digestResponse.text();
      console.error("Failed to fetch digest data:", detail);
      return NextResponse.json(
        { error: "Failed to fetch digest data" },
        { status: 500 },
      );
    }

    const data = (await digestResponse.json()) as DigestData;

    // Get all builders with email addresses
    const buildersSnap = await adminDb.collection("builders").get();

    const builders = buildersSnap.docs
      .map((d) => ({
        uid: d.id,
        ...(d.data() as {
          name?: string;
          handle?: string;
          email?: string;
          emailNotifications?: boolean;
        }),
      }))
      .filter(
        (b): b is typeof b & { name: string; handle: string; email: string } =>
          Boolean(b.name) && Boolean(b.handle) && Boolean(b.email),
      )
      // Respect notification preferences (default to opted-in)
      .filter((b) => b.emailNotifications !== false);

    const siteUrl = getSiteUrl();
    const emailConfigured = isEmailConfigured();
    const config = emailConfigured ? getEmailConfig() : null;

    let sent = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const builder of builders) {
      const html = generateDigestEmail(
        data,
        { name: builder.name, handle: builder.handle },
        siteUrl,
      );

      if (emailConfigured && config?.provider === "resend") {
        try {
          const response = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${config.apiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: `${config.fromName} <${config.fromEmail}>`,
              to: [builder.email],
              subject: `Buffalo Projects - Week of ${data.weekOf}`,
              html,
            }),
          });

          if (response.ok) {
            sent++;
          } else {
            failed++;
            const detail = await response.text();
            errors.push(`${builder.email}: ${detail}`);
          }
        } catch (err) {
          failed++;
          errors.push(
            `${builder.email}: ${err instanceof Error ? err.message : "Unknown error"}`,
          );
        }
      } else {
        // No email provider configured — log the email for development/testing
        console.warn(
          `[Digest] Would send to ${builder.email} (${builder.name})`,
        );
        console.warn(
          `[Digest] Subject: Buffalo Projects - Week of ${data.weekOf}`,
        );
        console.warn(`[Digest] HTML length: ${html.length} bytes`);
        sent++;
      }

      // Rate limit: 100ms between sends to avoid Resend throttling
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    return NextResponse.json({
      success: true,
      emailConfigured,
      recipients: builders.length,
      sent,
      failed,
      ...(errors.length > 0 ? { errors } : {}),
      digest: data,
    });
  } catch (err) {
    console.error("Error sending digest:", err);
    return NextResponse.json(
      { error: "Failed to send digest" },
      { status: 500 },
    );
  }
}

// ── Auth ──────────────────────────────────────────────────────────────

async function authorizeRequest(request: Request): Promise<boolean> {
  const cronSecret = process.env["CRON_SECRET"];
  const authHeader = request.headers.get("authorization");
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }

  const apiKey = request.headers.get("x-api-key");
  const digestKey = process.env["DIGEST_API_KEY"];
  if (digestKey && apiKey === digestKey) {
    return true;
  }

  const admin = await verifyAdmin(request);
  return admin !== null;
}

// ── Helpers ───────────────────────────────────────────────────────────

function buildInternalHeaders(request: Request): HeadersInit {
  const headers: HeadersInit = {};

  // Forward auth credentials so the internal fetch succeeds
  const authHeader = request.headers.get("Authorization");
  if (authHeader) {
    headers["Authorization"] = authHeader;
  }

  const apiKey = request.headers.get("x-api-key");
  if (apiKey) {
    headers["x-api-key"] = apiKey;
  }

  return headers;
}
