import type { ImageResponse } from "next/og";

import { FOUNDATIONS } from "@/tokens/foundations";

type OgFont = NonNullable<
  NonNullable<ConstructorParameters<typeof ImageResponse>[1]>["fonts"]
>[number];

export const OG_THEME = {
  background: {
    fallback: `linear-gradient(135deg, ${FOUNDATIONS.canvas} 0%, ${FOUNDATIONS.well} 55%, ${FOUNDATIONS.canvas} 100%)`,
    profile: `linear-gradient(135deg, ${FOUNDATIONS.canvas} 0%, ${FOUNDATIONS.well} 50%, ${FOUNDATIONS.canvas} 100%)`,
  },
  text: {
    primary: FOUNDATIONS.ink,
    secondary: FOUNDATIONS.ink2,
    tertiary: FOUNDATIONS.ink3,
  },
  surface: {
    base: FOUNDATIONS.canvas,
    elevated: FOUNDATIONS.card,
    strong: FOUNDATIONS.well,
    border: FOUNDATIONS.line,
    borderStrong: FOUNDATIONS.lineStrong,
    accent: FOUNDATIONS.liveTint,
    accentBorder: FOUNDATIONS.live,
    accentText: FOUNDATIONS.link,
  },
  card: {
    border: FOUNDATIONS.line,
  },
  /** The product's two faces. Satori can't read next/font, so `ogFonts()`
   * loads the same files; set `fontFamily` and pair `title` with
   * `titleWeight`, the only weight the title face has. */
  font: {
    text: "Public Sans",
    title: "Archivo Narrow",
    titleWeight: 600,
  },
} as const;

const FACES = [
  { name: OG_THEME.font.text, family: "Public+Sans", weight: 400 },
  { name: OG_THEME.font.text, family: "Public+Sans", weight: 500 },
  {
    name: OG_THEME.font.title,
    family: "Archivo+Narrow",
    weight: OG_THEME.font.titleWeight,
  },
] as const;

async function loadFace(face: (typeof FACES)[number]): Promise<OgFont> {
  // Without a browser user agent, Google Fonts serves TrueType, which Satori
  // reads (it can't read woff2).
  const css = await fetch(
    `https://fonts.googleapis.com/css2?family=${face.family}:wght@${face.weight}`,
    { signal: AbortSignal.timeout(5000) },
  ).then((response) => response.text());
  const url = /src: url\((.+?)\) format\('(?:opentype|truetype)'\)/u.exec(
    css,
  )?.[1];
  if (!url) {
    throw new Error(`No TrueType source for ${face.name} ${face.weight}`);
  }
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) {
    throw new Error(`Font fetch failed: ${response.status}`);
  }
  return {
    name: face.name,
    data: await response.arrayBuffer(),
    weight: face.weight,
    style: "normal",
  };
}

let loading: Promise<OgFont[]> | undefined;

/** The fonts for every ImageResponse, fetched once per server. If Google
 * Fonts can't be reached the card still renders, in Satori's default face,
 * and the next card tries again. */
export function ogFonts(): Promise<OgFont[]> {
  loading ??= Promise.all(FACES.map(loadFace)).catch(() => {
    loading = undefined;
    return [];
  });
  return loading;
}
