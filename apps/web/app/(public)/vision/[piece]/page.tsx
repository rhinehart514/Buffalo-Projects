import type { Metadata } from "next";

import { buildSeasonMetadata } from "../metadata";
import { BuildSeasonView } from "../View";

import {
  BUILD_SEASON_PIECE_IDS,
  BUILD_SEASON_PIECE_TITLES,
  type BuildSeasonPieceId,
} from "@/buildSeason/pieces";
import { publicPageMetadata } from "@/lib/publicPages";

interface Props {
  params: Promise<{ piece: string }>;
}

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return BUILD_SEASON_PIECE_IDS.map((piece) => ({ piece }));
}

function pieceId(value: string): BuildSeasonPieceId {
  return BUILD_SEASON_PIECE_IDS.find((id) => id === value) ?? "jobs";
}

/** A folder's own address: the page with its sheet open, and its own card. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const piece = pieceId((await params).piece);
  const title = BUILD_SEASON_PIECE_TITLES[piece];
  return publicPageMetadata({
    ...buildSeasonMetadata,
    title: { absolute: `${title} · Vision · Buffalo Projects` },
    // One page, six ways in: search sees only /vision.
    alternates: { canonical: "/vision" },
    openGraph: {
      title: `${title} · Buffalo Projects`,
      description:
        "What Buffalo Projects is building. Get told when it's ready.",
    },
  });
}

export default async function BuildSeasonPiecePage({ params }: Props) {
  return <BuildSeasonView open={pieceId((await params).piece)} />;
}
