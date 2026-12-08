import { checkStageLine, readCheckForShare } from "../shareRead";

import { BADGE_HEADERS, labelBadge } from "@/lib/badgeSvg";
import { clipText, shortCardDate } from "@/lib/shareCard";
import { FOUNDATIONS } from "@/tokens/foundations";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /check/badge.svg?address=…: a README badge with the address's stage,
 * read from public evidence. It links back to the same check, so anyone who
 * sees it can check their own. Six hours fresh; a failed read is retried soon.
 */
export async function GET(request: Request) {
  const check = await readCheckForShare(new URL(request.url));
  const value = check
    ? clipText(
        `${checkStageLine(check)} · checked ${shortCardDate(check.checkedAt)}`,
        40,
      )
    : "not checked yet";
  const reached = check && check.stage.stage !== "idea";
  return new Response(
    labelBadge({
      label: "Buffalo Projects",
      value,
      color: reached ? FOUNDATIONS.action : FOUNDATIONS.ink3,
      title: `${value} on Buffalo Projects`,
    }),
    {
      headers: {
        ...BADGE_HEADERS,
        "Cache-Control": check
          ? "public, max-age=21600, s-maxage=21600, stale-while-revalidate=86400"
          : "public, max-age=300, s-maxage=300",
      },
    },
  );
}
