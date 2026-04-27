/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { promises as fs } from "fs";
import path from "path";

import type { Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

interface VercelCron {
  path: string;
  schedule: string;
}

interface CronInfo {
  name: string;
  path: string;
  schedule: string;
  lastRun: string | null;
  lastStatus: "ok" | "error" | null;
}

/**
 * Pull cron definitions from vercel.json and discover cron route directories
 * under app/api/cron/*. Falls back to vercel.json if the FS scan fails (e.g.
 * read-only deploy bundle).
 */
async function loadCronMetadata(): Promise<VercelCron[]> {
  const cwd = process.cwd();
  const vercelPath = path.join(cwd, "vercel.json");
  try {
    const raw = await fs.readFile(vercelPath, "utf-8");
    const parsed = JSON.parse(raw) as { crons?: VercelCron[] };
    return parsed.crons ?? [];
  } catch (err) {
    logger.warn("Could not read vercel.json for cron metadata", err);
    return [];
  }
}

/**
 * GET /api/admin/crons
 *
 * Returns the list of cron jobs registered in vercel.json, joined with the
 * latest entry from the `cronRuns` collection (if it exists).
 */
export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 403 },
    );
  }

  try {
    const crons = await loadCronMetadata();

    const enriched: CronInfo[] = await Promise.all(
      crons.map(async (c) => {
        // Derive a stable name from the path: /api/cron/foo -> foo
        const segments = c.path.split("/").filter(Boolean);
        const name = segments[segments.length - 1] ?? c.path;

        let lastRun: string | null = null;
        let lastStatus: "ok" | "error" | null = null;
        try {
          const snap = await adminDb
            .collection("cronRuns")
            .where("name", "==", name)
            .orderBy("ranAt", "desc")
            .limit(1)
            .get();
          if (!snap.empty) {
            const data = snap.docs[0]!.data();
            const ranAt = data["ranAt"] as Timestamp | undefined;
            lastRun =
              ranAt && typeof ranAt.toDate === "function"
                ? ranAt.toDate().toISOString()
                : null;
            const status = data["status"];
            lastStatus = status === "ok" || status === "error" ? status : null;
          }
        } catch {
          // cronRuns collection may not exist yet — leave null.
        }

        return {
          name,
          path: c.path,
          schedule: c.schedule,
          lastRun,
          lastStatus,
        };
      }),
    );

    return NextResponse.json({ ok: true, data: { crons: enriched } });
  } catch (err) {
    logger.error("Error listing crons:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to list crons" },
      { status: 500 },
    );
  }
}
