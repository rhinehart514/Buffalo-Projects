import type { Metadata } from "next";

import { DeadLink } from "./DeadLink";
import { Opened } from "./Opened";

import { exchangeForLink } from "@/exchanges/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "A question for you",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * The page the other side opens from a link. No account. A link that opens
 * nothing says so here, before any client code loads; a failed read throws to
 * the error boundary rather than passing for a dead link.
 */
export default async function ExchangeLinkPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!(await exchangeForLink(token))) {
    return (
      <DeadLink>
        It expired, was withdrawn, or was copied wrong. Ask whoever sent it for
        a new one.
      </DeadLink>
    );
  }
  return <Opened token={token} />;
}
