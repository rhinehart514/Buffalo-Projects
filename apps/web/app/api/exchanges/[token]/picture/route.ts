import { isClosed } from "@/exchanges/core";
import { sharedPicture } from "@/exchanges/sharedProject";
import { exchangeForLink } from "@/exchanges/store";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { httpResponse } from "@/lib/http/response";
import { pictureResponse } from "@/projectRecord/check/picture";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/exchanges/:token/picture: the picture of the project this link
 * shares, for as long as the link still opens it.
 */
export async function GET(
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
  const linked = await exchangeForLink((await params).token);
  if (
    !linked ||
    linked.exchange.kind !== "share" ||
    isClosed(linked.exchange)
  ) {
    return httpResponse(null, { status: 404 });
  }
  const picture = await sharedPicture(linked.uid, linked.exchange).catch(
    () => null,
  );
  return pictureResponse(picture);
}
