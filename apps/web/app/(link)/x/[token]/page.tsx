import type { Metadata } from "next";

import { Opened } from "./Opened";

import { FormPage } from "@/components/patterns/FormPage";

export const metadata: Metadata = {
  // The link carries a question or a project someone sent; the page says which.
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
      <Opened token={(await params).token} />
    </FormPage>
  );
}
