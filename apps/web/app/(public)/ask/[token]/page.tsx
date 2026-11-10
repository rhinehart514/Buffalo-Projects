import type { Metadata } from "next";

import { EmployerReadScreen } from "@/exchanges/ui/EmployerRead";

export const metadata: Metadata = {
  title: "Questions about your postings | Buffalo Projects",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** The page an employer opens to answer what people asked about its postings. */
export default async function EmployerReadPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return <EmployerReadScreen token={(await params).token} />;
}
