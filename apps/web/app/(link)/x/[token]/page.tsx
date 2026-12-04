import type { Metadata } from "next";

import { Opened } from "./Opened";

import { FormPage } from "@/components/patterns/FormPage";

export const metadata: Metadata = {
  title: "A question for you",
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
