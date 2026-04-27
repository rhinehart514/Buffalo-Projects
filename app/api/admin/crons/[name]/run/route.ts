import { promises as fs } from "fs";
import path from "path";

import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { adminDb } from "@/services/firebaseAdmin";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

interface VercelCron {
  path: string;
  schedule: string;
}

async function loadCron(name: string): Promise<VercelCron | null> {
  try {
    const raw = await fs.readFile(
      path.join(process.cwd(), "vercel.json"),
      "utf-8",
    );
    const parsed = JSON.parse(raw) as { crons?: VercelCron[] };
    const list = parsed.crons ?? [];
    return (
      list.find((c) => {
        const segments = c.path.split("/").filter(Boolean);
        return segments[segments.length - 1] === name;
      }) ?? null
    );
  } catch {
    return null;
  }
}

/**
 * POST /api/admin/crons/[name]/run
 *
 * Manually trigger a cron job. Requires admin auth, then dispatches an
 * authenticated request to the matching /api/cron/* endpoint using the
 * shared CRON_SECRET (same auth model as Vercel cron triggers).
 *
 * Records the result in `cronRuns` for the /api/admin/crons listing.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 403 },
    );
  }

  const { name } = await params;
  const cronSecret = process.env["CRON_SECRET"];
  if (!cronSecret) {
    return NextResponse.json(
      { ok: false, error: "CRON_SECRET not configured" },
      { status: 500 },
    );
  }

  const cron = await loadCron(name);
  if (!cron) {
    return NextResponse.json(
      { ok: false, error: `Cron '${name}' not found` },
      { status: 404 },
    );
  }

  const siteUrl = getSiteUrl();
  const target = `${siteUrl}${cron.path}`;
  const startedAt = Date.now();

  let status: "ok" | "error" = "ok";
  let httpStatus = 0;
  let responseBody: unknown = null;
  let errorMessage: string | null = null;

  try {
    const res = await fetch(target, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cronSecret}`,
        "Content-Type": "application/json",
      },
    });
    httpStatus = res.status;
    try {
      responseBody = await res.json();
    } catch {
      responseBody = await res.text();
    }
    if (!res.ok) {
      status = "error";
      errorMessage = `HTTP ${res.status}`;
    }
  } catch (err) {
    status = "error";
    errorMessage = err instanceof Error ? err.message : String(err);
    logger.error(`Manual cron '${name}' invocation failed`, err);
  }

  const durationMs = Date.now() - startedAt;

  // Best-effort audit log.
  try {
    await adminDb.collection("cronRuns").add({
      name,
      path: cron.path,
      ranAt: FieldValue.serverTimestamp(),
      triggeredBy: admin.uid,
      trigger: "admin-manual",
      status,
      httpStatus,
      durationMs,
      error: errorMessage,
    });
  } catch (err) {
    logger.warn("Failed to record cronRuns entry", err);
  }

  if (status !== "ok") {
    return NextResponse.json(
      {
        ok: false,
        error: errorMessage ?? "Cron run failed",
        data: { name, httpStatus, durationMs, response: responseBody },
      },
      { status: 502 },
    );
  }

  return NextResponse.json({
    ok: true,
    data: { name, httpStatus, durationMs, response: responseBody },
  });
}
