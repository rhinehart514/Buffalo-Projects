import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { intelligenceEnabled } from "@/intelligence/policy";
import { DiscoverySearch } from "@/intelligence/ui/DiscoverySearch";
import { publicPageMetadata } from "@/lib/publicPages";

export const dynamic = "force-dynamic";
export const metadata: Metadata = publicPageMetadata({
  title: "Find a way forward in Buffalo",
  robots: { index: false, follow: false },
});
export default function IntelligencePage() {
  if (!intelligenceEnabled()) {
    notFound();
  }
  return (
    <div className="intel-page">
      <header className="intel-heading">
        <p className="intel-eyebrow">Buffalo Projects</p>
        <h1>Find a way forward in Buffalo.</h1>
        <p>
          A project to help with. Something to learn. A place, an opening, or
          evidence worth following. Start with what you are trying to do.
        </p>
        <a href="/">Back to the map</a>
      </header>
      <DiscoverySearch />
    </div>
  );
}
