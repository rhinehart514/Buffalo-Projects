import { checkStageLine, readCheckForShare } from "../shareRead";

import { shareCardImage, shortCardDate } from "@/lib/shareCard";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /check/card?address=…: the link preview of one check, cached an hour. */
export async function GET(request: Request) {
  const check = await readCheckForShare(new URL(request.url));
  const image = check
    ? shareCardImage({
        kind: "Check",
        title: check.name,
        subtitle: check.address
          .replace(/^https?:\/\/(?:www\.)?/iu, "")
          .replace(/\/$/u, ""),
        facts: [
          checkStageLine(check),
          check.repository?.commits30d
            ? `${check.repository.commitsCapped ? "100+" : check.repository.commits30d} commits in 30 days`
            : null,
        ],
        footer: `Checked ${shortCardDate(check.checkedAt)} · check anything you've made at buffaloprojects.com/check`,
      })
    : shareCardImage({
        kind: "Check",
        title: "Check anything you've made",
        subtitle: "A site, a shop page or a public GitHub repository",
        footer: "buffaloprojects.com/check · no account",
      });
  image.headers.set(
    "Cache-Control",
    check
      ? "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400"
      : "public, max-age=300, s-maxage=300",
  );
  return image;
}
