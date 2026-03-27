import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import {
  getBuilderByHandle,
  listBuilders,
  updateBuilder,
} from "@/services/acceleratorService";

// ── URL Health Check ─────────────────────────────────────────────────
// POST /api/monitor/check        — batch check all builders with projectUrl
// GET  /api/monitor/check?handle= — check a single builder's URL

// ── Helpers ──────────────────────────────────────────────────────────

function normalizeUrl(raw: string): string | null {
  let url = raw.trim();
  if (!url) {
    return null;
  }

  // Auto-add https:// if no protocol
  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }

  try {
    new URL(url); // validate
    return url;
  } catch (_err) {
    return null;
  }
}

async function checkUrl(url: string): Promise<"live" | "down"> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      method: "HEAD",
      signal: controller.signal,
      redirect: "follow",
    });
    clearTimeout(timeout);
    return res.ok || (res.status >= 300 && res.status < 400) ? "live" : "down";
  } catch (_err) {
    return "down";
  }
}

/**
 * Check auth: either x-api-key matches MONITOR_API_KEY env var, or admin auth.
 */
async function isAuthorized(request: Request): Promise<boolean> {
  const cronSecret = process.env["CRON_SECRET"];
  const authHeader = request.headers.get("authorization");
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }

  const apiKey = request.headers.get("x-api-key");
  const monitorKey = process.env["MONITOR_API_KEY"];
  if (monitorKey && apiKey === monitorKey) {
    return true;
  }

  const admin = await verifyAdmin(request);
  return admin !== null;
}

// ── Batch check (shared by GET cron + POST) ─────────────────────────

async function runBatchCheck() {
  try {
    const allBuilders = await listBuilders();
    const withUrls = allBuilders.filter(
      (b) => b.projectUrl && b.projectUrl.trim().length > 0,
    );

    let live = 0;
    let down = 0;

    const BATCH_SIZE = 5;
    for (let i = 0; i < withUrls.length; i += BATCH_SIZE) {
      const batch = withUrls.slice(i, i + BATCH_SIZE);
      const results = await Promise.all(
        batch.map(async (builder) => {
          const normalized = normalizeUrl(builder.projectUrl!);
          if (!normalized) {
            return { uid: builder.uid, status: "down" as const };
          }
          const status = await checkUrl(normalized);
          return { uid: builder.uid, status };
        }),
      );

      for (const result of results) {
        try {
          await updateBuilder(result.uid, {
            projectUrlStatus: result.status,
            projectUrlLastChecked: new Date(),
          });
          if (result.status === "live") {
            live++;
          } else {
            down++;
          }
        } catch (err) {
          console.error(`Failed to update builder ${result.uid} status:`, err);
          down++;
        }
      }
    }

    return NextResponse.json({
      checked: withUrls.length,
      live,
      down,
    });
  } catch (err) {
    console.error("Batch monitor check error:", err);
    return NextResponse.json(
      { error: "Failed to run batch check" },
      { status: 500 },
    );
  }
}

// ── GET: Single URL check (or cron-triggered batch) ─────────────────

export async function GET(request: Request) {
  const url = new URL(request.url);
  const handle = url.searchParams.get("handle");

  // Cron-triggered batch check: no handle param + valid cron auth
  if (!handle) {
    const authorized = await isAuthorized(request);
    if (!authorized) {
      return NextResponse.json(
        { error: "handle query parameter is required" },
        { status: 400 },
      );
    }
    return runBatchCheck();
  }

  try {
    const builder = await getBuilderByHandle(handle);
    if (!builder) {
      return NextResponse.json({ error: "Builder not found" }, { status: 404 });
    }

    if (!builder.projectUrl) {
      return NextResponse.json({
        status: "unknown" as const,
        lastChecked: null,
        url: null,
      });
    }

    const normalized = normalizeUrl(builder.projectUrl);
    if (!normalized) {
      await updateBuilder(builder.uid, {
        projectUrlStatus: "down",
        projectUrlLastChecked: new Date(),
      });
      return NextResponse.json({
        status: "down" as const,
        lastChecked: new Date().toISOString(),
        url: builder.projectUrl,
        reason: "malformed URL",
      });
    }

    const status = await checkUrl(normalized);
    const now = new Date();

    await updateBuilder(builder.uid, {
      projectUrlStatus: status,
      projectUrlLastChecked: now,
    });

    return NextResponse.json({
      status,
      lastChecked: now.toISOString(),
      url: normalized,
    });
  } catch (err) {
    console.error("Monitor check error:", err);
    return NextResponse.json({ error: "Failed to check URL" }, { status: 500 });
  }
}

// ── POST: Batch check all builders ───────────────────────────────────

export async function POST(request: Request) {
  const authorized = await isAuthorized(request);
  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return runBatchCheck();
}
