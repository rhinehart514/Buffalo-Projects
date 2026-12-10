import type { Metadata } from "next";

import { FormPage } from "@/components/patterns/FormPage";
import { LinkScreen } from "@/exchanges/ui/LinkScreen";

export const metadata: Metadata = {
  // The link carries a question, an answer or an agreement someone sent.
  title: "Sent to you",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** The page the other side of an Exchange opens from a link. No account. */
export default async function ExchangeLinkPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <FormPage>
      <LinkScreen token={(await params).token} />
    </FormPage>
  );
}
