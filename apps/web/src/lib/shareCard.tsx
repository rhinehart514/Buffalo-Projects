import { ImageResponse } from "next/og";

import { OG_THEME } from "./ogTheme";

import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";

/**
 * The link preview for one shared thing (a job, an event, a holiday roundup,
 * a check): its own title and facts, so a pasted link in a chat shows what
 * was sent instead of the site-wide card. Every fact comes from the page's
 * own record; the card never adds one.
 */
export const SHARE_CARD_SIZE = { width: 1200, height: 630 } as const;
export const SHARE_CARD_TYPE = "image/png";

/**
 * What lets the CDN keep a share image; without it every unfurl reaches the
 * server. Give the page's own `revalidate`, so an image never outlives its
 * page. Each public image opts in here rather than by an address rule in
 * next.config, so a private link's image or an error can't be cached by it.
 */
export function shareImageCache(seconds: number): { "Cache-Control": string } {
  return {
    "Cache-Control": `public, max-age=0, s-maxage=${seconds}, must-revalidate`,
  };
}

export interface ShareCard {
  /** "Job", "Event", "Holiday events": after "Buffalo Projects ·". */
  readonly kind: string;
  readonly title: string;
  /** The employer, the host, the address checked. */
  readonly subtitle?: string | null;
  /** Short facts the source stated: pay, date, place. Empty ones are dropped. */
  readonly facts?: readonly (string | null | undefined)[];
  /** "Checked Dec 8 · from acv.com". */
  readonly footer?: string | null;
  /** A data URI from `shareCardPhoto`; the card's right third when present. */
  readonly photo?: string | null;
  /** How long the CDN keeps it. Only for a public thing; left out, not at all. */
  readonly cacheSeconds?: number;
}

export function clipText(value: string, length: number): string {
  const clean = value.replace(/\s+/gu, " ").trim();
  return clean.length > length
    ? `${clean.slice(0, length - 1).trimEnd()}…`
    : clean;
}

function titleSize(title: string, narrow: boolean): number {
  const room = narrow ? 0.7 : 1;
  if (title.length <= 28 / room) {
    return 76;
  }
  if (title.length <= 48 / room) {
    return 62;
  }
  return 50;
}

export function shareCardImage(card: ShareCard): ImageResponse {
  const narrow = Boolean(card.photo);
  const title = clipText(card.title, narrow ? 70 : 90);
  const facts = (card.facts ?? [])
    .filter((fact): fact is string => Boolean(fact?.trim()))
    .map((fact) => clipText(fact, 40))
    .slice(0, 3);
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: OG_THEME.background.profile,
        color: OG_THEME.text.primary,
        fontFamily: "General Sans, system-ui, sans-serif",
      }}
    >
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "60px 64px 56px 72px",
        }}
      >
        <span
          style={{
            fontSize: 22,
            letterSpacing: "0.2em",
            textTransform: "uppercase",
            color: OG_THEME.text.secondary,
          }}
        >
          {`Buffalo Projects · ${card.kind}`}
        </span>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <h1
            style={{
              fontSize: titleSize(title, narrow),
              fontWeight: 700,
              margin: 0,
              lineHeight: 1.05,
            }}
          >
            {title}
          </h1>
          {card.subtitle ? (
            <p
              style={{
                fontSize: 34,
                margin: 0,
                color: OG_THEME.text.secondary,
              }}
            >
              {clipText(card.subtitle, narrow ? 40 : 60)}
            </p>
          ) : null}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {facts.length ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              {facts.map((fact) => (
                <span
                  key={fact}
                  style={{
                    fontSize: 28,
                    padding: "8px 18px",
                    borderRadius: 999,
                    background: OG_THEME.surface.elevated,
                    border: `1px solid ${OG_THEME.surface.border}`,
                  }}
                >
                  {fact}
                </span>
              ))}
            </div>
          ) : null}
          {card.footer ? (
            <span style={{ fontSize: 24, color: OG_THEME.text.tertiary }}>
              {clipText(card.footer, narrow ? 56 : 80)}
            </span>
          ) : null}
        </div>
      </div>
      {card.photo ? (
        <img
          src={card.photo}
          alt=""
          width={400}
          height={630}
          style={{ width: 400, height: 630, objectFit: "cover" }}
        />
      ) : null}
    </div>,
    {
      ...SHARE_CARD_SIZE,
      headers: card.cacheSeconds
        ? shareImageCache(card.cacheSeconds)
        : undefined,
    },
  );
}

const PHOTO_TYPES = new Set(["image/png", "image/jpeg"]);
const PHOTO_LIMIT_BYTES = 3_000_000;

/**
 * The host's own picture as a data URI the card can draw, or null when it
 * can't be read quickly. A card without a picture beats a failed preview.
 */
export async function shareCardPhoto(
  url: string | null | undefined,
  fetcher: typeof fetch = fetch,
): Promise<string | null> {
  if (!url) {
    return null;
  }
  try {
    const response = await fetcher(url, {
      signal: AbortSignal.timeout(2500),
    });
    const type = response.headers.get("content-type")?.split(";")[0]?.trim();
    if (!response.ok || !type || !PHOTO_TYPES.has(type)) {
      return null;
    }
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > PHOTO_LIMIT_BYTES) {
      return null;
    }
    return `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
  } catch {
    return null;
  }
}

/** "Dec 8" in Buffalo, or "Dec 8, 2025" outside this year. */
export function shortCardDate(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year:
      date.getUTCFullYear() === now.getUTCFullYear() ? undefined : "numeric",
    timeZone: BUFFALO_TIME_ZONE,
  }).format(date);
}
