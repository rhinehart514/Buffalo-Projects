import { OUTBOUND_CLICKS_COLLECTION } from "@/adapters/outboundClicks";
import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import {
  OUTBOUND_CLICK_WINDOW_DAYS,
  summarizeOutboundClicks,
} from "@/lib/outboundClickReport";
import { adminDb } from "@/services/firebaseAdmin";
import { verifyAdmin } from "@/services/http/adminAuth";
import { todayIso } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";
import { logger } from "@/utils/logger";

const headers = { "Cache-Control": CACHE_CONTROL.privateNoStore };

/**
 * GET /api/admin/outbound-clicks
 *
 * The last 30 Buffalo calendar days of outbound clicks: per day by kind and
 * link, and the most-clicked listings. Reads the aggregate counters only.
 */
export async function GET(request: Request) {
  if (!(await verifyAdmin(request))) {
    return jsonResponse(
      { error: "Unauthorized" },
      { status: adminRejectionStatus(request, "unauthorized"), headers },
    );
  }
  try {
    const until = todayIso();
    const since = new Date(
      Date.parse(`${until}T00:00:00Z`) -
        (OUTBOUND_CLICK_WINDOW_DAYS - 1) * DAY_MS,
    )
      .toISOString()
      .slice(0, 10);
    const snapshot = await adminDb
      .collection(OUTBOUND_CLICKS_COLLECTION)
      .where("date", ">=", since)
      .get();
    const data = summarizeOutboundClicks({
      docs: snapshot.docs.map((doc) => doc.data()),
      since,
      until,
    });
    return jsonResponse({ ok: true, data }, { headers });
  } catch (error) {
    logger.error("Failed to read outbound clicks", error);
    return jsonResponse(
      { ok: false, error: "Could not read outbound clicks" },
      { status: 500, headers },
    );
  }
}
