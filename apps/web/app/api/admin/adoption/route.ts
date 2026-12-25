import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { readAdoption } from "@/projectRecord/adoptionStore";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { verifyAdmin } from "@/services/http/adminAuth";
import { logger } from "@/utils/logger";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const headers = { "Cache-Control": CACHE_CONTROL.privateNoStore };

/**
 * GET /api/admin/adoption
 *
 * The two numbers that decide the builder side (docs/product.md), by week
 * for the last eight weeks: non-admin builders whose record updated from
 * evidence, and opens of their shared projects; plus builders current four
 * straight weeks. Counts only.
 */
export async function GET(request: Request) {
  if (!(await verifyAdmin(request))) {
    return jsonResponse(
      { error: "Unauthorized" },
      { status: adminRejectionStatus(request, "unauthorized"), headers },
    );
  }
  try {
    const data = await readAdoption({
      db: adminDb,
      auth: adminAuth,
      adminEmails: process.env["ADMIN_EMAILS"],
    });
    return jsonResponse({ ok: true, data }, { headers });
  } catch (error) {
    logger.error("Failed to read builder adoption", error);
    return jsonResponse(
      { ok: false, error: "Could not read builder adoption" },
      { status: 500, headers },
    );
  }
}
