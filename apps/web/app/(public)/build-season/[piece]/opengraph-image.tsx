import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";

import {
  BUILD_SEASON_PIECE_IDS,
  BUILD_SEASON_PIECE_TITLES,
  buildSeasonArtPath,
  type BuildSeasonPieceId,
} from "@/buildSeason/pieces";
import { BUILD_SEASON_COLORS } from "@/tokens/buildSeason";

export const alt = "Build Season 2027 on Buffalo Projects";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

export function generateStaticParams() {
  return BUILD_SEASON_PIECE_IDS.map((piece) => ({ piece }));
}

/** The folder's baked art with its name over it, for links shared anywhere. */
export default async function Image({
  params,
}: {
  params: Promise<{ piece: string }>;
}) {
  const { piece: raw } = await params;
  const piece: BuildSeasonPieceId =
    BUILD_SEASON_PIECE_IDS.find((id) => id === raw) ?? "jobs";
  const art = await readFile(
    path.join(process.cwd(), "public", buildSeasonArtPath(piece, "og")),
  );
  const background = `data:image/jpeg;base64,${art.toString("base64")}`;
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        background: BUILD_SEASON_COLORS.night,
        color: BUILD_SEASON_COLORS.paper,
        fontFamily: "system-ui, sans-serif",
      }}
    >
      {/* Satori draws the background from a data URL; it is decoration. */}
      <img
        alt=""
        src={background}
        width={1200}
        height={630}
        style={{ position: "absolute" }}
      />
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: 1200,
          height: 630,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          padding: "64px 72px",
          backgroundImage: `linear-gradient(to bottom, transparent 25%, ${BUILD_SEASON_COLORS.night})`,
        }}
      >
        <span
          style={{
            fontSize: 24,
            letterSpacing: "0.2em",
            color: BUILD_SEASON_COLORS.trailBlue,
          }}
        >
          BUILD SEASON 2027
        </span>
        <span style={{ fontSize: 96, fontWeight: 700, lineHeight: 1.05 }}>
          {BUILD_SEASON_PIECE_TITLES[piece]}
        </span>
        <span style={{ fontSize: 28, marginTop: 16, opacity: 0.75 }}>
          buffaloprojects.com/build-season/{piece}
        </span>
      </div>
    </div>,
    size,
  );
}
