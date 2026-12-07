import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FormPage } from "@/components/patterns/FormPage";
import { openEmployerRead } from "@/organizations/employerReadComposition";
import { EmployerReadScreen } from "@/organizations/ui/EmployerReadScreen";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = {
  title: "Your open roles",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** What an employer opens from a private link: a few of its roles, one tap each. */
export default async function EmployerReadPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const view = await openEmployerRead(token);
  if (!view) {
    notFound();
  }
  return (
    <FormPage wide>
      <EmployerReadScreen token={token} initial={view} />
    </FormPage>
  );
}
