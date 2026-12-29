import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SellDesk } from "./SellDesk";

import { ReadPage } from "@/components/patterns/ReadPage";
import { publicPageMetadata } from "@/lib/publicPages";
import { firstSaleOpen } from "@/plan/gate";
import { scoutOpenFor } from "@/scout/gate";

export const metadata: Metadata = publicPageMetadata({
  title: "Your first sale in Buffalo",
  description:
    "Say what you make. See what New York and your county ask for first, how long each takes, and which markets around Buffalo are taking sellers. Every line links the page it came from. Free, no account.",
  path: "/sell",
});

/** The gate is read on each visit, so opening it needs no rebuild. */
export const dynamic = "force-dynamic";

export default function SellPage() {
  if (!firstSaleOpen()) {
    notFound();
  }
  return (
    <ReadPage crumbs={[{ label: "Buffalo Projects", href: "/" }]}>
      {/* No id is anyone's: true only once projects hold plans for everyone. */}
      <SellDesk keeps={scoutOpenFor("")} />
    </ReadPage>
  );
}
