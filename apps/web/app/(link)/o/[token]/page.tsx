import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FormPage } from "@/components/patterns/FormPage";
import { OutsideHandoffScreen } from "@/profile/public/record/OutsideHandoffScreen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Something asked of you",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * The private link someone outside a project was given (12/17): one ask,
 * nothing of the project, no sign-in. They say they're on it, ask a
 * question, finish it with a link, or decline.
 */
export default async function OutsideHandoffPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!/^[\w-]{32}$/u.test(token)) {
    notFound();
  }
  return (
    <FormPage width="narrow" align="top">
      <OutsideHandoffScreen token={token} />
    </FormPage>
  );
}
