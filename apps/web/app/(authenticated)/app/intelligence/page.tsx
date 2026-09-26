import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { intelligenceEnabled } from "@/intelligence/runtime";
import { IntelligenceWorkspace } from "@/intelligence/ui/IntelligenceWorkspace";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your intentions and updates | Buffalo Projects",
  robots: { index: false, follow: false },
};
export default function IntelligenceWorkspacePage() {
  if (!intelligenceEnabled()) {
    notFound();
  }
  return <IntelligenceWorkspace />;
}
