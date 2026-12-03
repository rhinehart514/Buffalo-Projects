import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { IndexPage } from "@/components/patterns/IndexPage";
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
    <IndexPage
      crumbs={[{ label: "Map", href: "/" }]}
      title="Find a way forward in Buffalo."
      summary="A project to help with. Something to learn. A place, an opening, or evidence worth following. Start with what you are trying to do."
    >
      {/* The search's own rules are scoped to .intel-page; framed drops its
          page width and padding, which IndexPage now owns. */}
      <div className="intel-page intel-page--framed">
        <DiscoverySearch />
      </div>
    </IndexPage>
  );
}
