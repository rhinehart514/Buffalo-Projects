import { NextResponse, type NextRequest } from "next/server";

import { asksViewHref } from "../builders/views";

import { ASKS_PARAMS } from "@/components/public/asksIndex";
import { readAsksParams } from "@/projectAsks/indexParams";

/**
 * Open asks are a view of /builders now. The old address keeps working with a
 * 308, carrying its search and page cursor; each ask's own page stays at
 * /asks/[id]. A route, not a page, so the public layout's loading state
 * cannot turn the move into a 200 that refreshes.
 */
export function GET(request: NextRequest) {
  const search = request.nextUrl.searchParams;
  const params = readAsksParams({
    [ASKS_PARAMS.query]: search.get(ASKS_PARAMS.query) ?? undefined,
    [ASKS_PARAMS.cursor]: search.get(ASKS_PARAMS.cursor) ?? undefined,
  });
  return NextResponse.redirect(new URL(asksViewHref(params), request.url), 308);
}
