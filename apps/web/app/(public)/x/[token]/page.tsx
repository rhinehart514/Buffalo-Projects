import type { Metadata } from "next";

import { LinkScreen } from "@/exchanges/ui/LinkScreen";

export const metadata: Metadata = {
  title: "A question for you | Buffalo Projects",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** The page the other side of an Exchange opens from a link. No account. */
export default async function ExchangeLinkPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return <LinkScreen token={(await params).token} />;
}
