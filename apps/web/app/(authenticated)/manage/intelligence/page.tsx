import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { intelligenceEnabled } from "@/intelligence/runtime";
import { IntelligenceOperator } from "@/intelligence/ui/IntelligenceOperator";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Intelligence operations | Buffalo Projects",
  robots: { index: false, follow: false },
};
export default function IntelligenceOperatorPage() {
  if (!intelligenceEnabled()) {
    notFound();
  }
  return <IntelligenceOperator />;
}
