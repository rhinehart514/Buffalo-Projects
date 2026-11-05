import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { httpResponse } from "@/lib/http/response";
import { presenceCalendar } from "@/presence/model";
import { marksFor, uidForCalendar } from "@/presence/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/presence/calendar/{token}: the nights this person is going to, as
 * a calendar Google, Apple or Outlook can subscribe to. The token is the only
 * key; anyone holding the link can read it, and rotating it cuts them off.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const limited = await enforce("api.read", ipIdentifier(request));
  if (limited) {
    return limited;
  }
  const { token } = await params;
  const uid = await uidForCalendar(token.replace(/\.ics$/, ""));
  if (!uid) {
    return httpResponse("Not found", { status: 404 });
  }
  const marks = await marksFor(uid);
  return httpResponse(
    presenceCalendar(marks, "https://buffaloprojects.com", new Date()),
    {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Cache-Control": "private, max-age=900",
      },
    },
  );
}
