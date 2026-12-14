import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Properties, Property } from "@/components/patterns/Properties";
import { ReadPage } from "@/components/patterns/ReadPage";
import { STAGE } from "@/profile/public/record/words";
import { projectCardsOpen, readPublicCard } from "@/projectRecord/cards";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = {
  // A card is opened from its address; it is never listed, indexed or followed.
  title: "Project card",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

/**
 * A project's opt-in card: its name, the owner's one line, its Stage and the
 * charts the owner picked, read from sources. Off (404) until
 * PROJECT_CARDS_OPEN=1. Names no person. The screen's design comes later.
 */
export default async function ProjectCardPage({
  params,
}: {
  params: Promise<{ cardId: string }>;
}) {
  if (!projectCardsOpen()) {
    notFound();
  }
  const card = await readPublicCard(adminDb, (await params).cardId, new Date());
  if (!card) {
    notFound();
  }
  return (
    <ReadPage title={card.name} lede={card.line}>
      <Properties>
        <Property label="Stage">{STAGE[card.stage].word}</Property>
        {card.charts.map((chart) => (
          <Property key={chart.key} label={chart.name}>
            {chart.figure}
          </Property>
        ))}
      </Properties>
    </ReadPage>
  );
}
