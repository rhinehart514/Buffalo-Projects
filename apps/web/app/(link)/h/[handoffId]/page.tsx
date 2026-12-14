import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FormPage } from "@/components/patterns/FormPage";
import { HandoffScreen } from "@/profile/public/record/HandoffScreen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "A handoff",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * The short link an agent gives its person: one handoff, and the step that
 * waits on them, approved in one tap. Signed in only; nothing here is public.
 */
export default async function HandoffPage({
  params,
}: {
  params: Promise<{ handoffId: string }>;
}) {
  const { handoffId } = await params;
  if (!/^[A-Za-z0-9_-]{1,128}$/u.test(handoffId)) {
    notFound();
  }
  return (
    <FormPage width="narrow" align="top">
      <HandoffScreen handoffId={handoffId} />
    </FormPage>
  );
}
