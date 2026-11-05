import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { intelligenceEnabled } from "@/intelligence/policy";
import { IntelligenceWorkspace } from "@/intelligence/ui/IntelligenceWorkspace";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your intentions and updates",
  robots: { index: false, follow: false },
};
export default function IntelligenceWorkspacePage() {
  if (!intelligenceEnabled()) {
    notFound();
  }
  return <IntelligenceWorkspace />;
}
