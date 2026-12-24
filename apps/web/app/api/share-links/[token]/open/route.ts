import { jsonResponse } from "@/lib/http/response";
import { recordShareLinkOpen } from "@/projectRecord/shareLinks";
import { adminDb } from "@/services/firebaseAdmin";
import { verifyNetworkSubject } from "@/services/http/networkAuth";
import { enforce, ipIdentifier } from "@/services/http/rateLimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * POST /api/share-links/:token/open: the reader has the project sent to them
 * at /s/:token in front of them. Called by the page after it has been visible
 * for a moment, never on load, so a link scanner is not counted as a person.
 * A signed-in reader sends their token so the project's own people are left out.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const limited = await enforce(
    "api.exchange-link-read",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }
  const reader = await verifyNetworkSubject(request);
  return jsonResponse({
    counted: await recordShareLinkOpen(
      adminDb,
      (await params).token,
      new Date(),
      reader?.uid ?? null,
    ),
  });
}
