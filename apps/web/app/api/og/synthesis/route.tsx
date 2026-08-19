import { ImageResponse } from "next/og";

import { COLOR_PRIMITIVES, TEXT } from "@/tokens";

export const revalidate = 3600;

// next/og renders on the edge runtime and needs literal color values at
// paint time. We pull them straight from the token primitives (no
// hand-copied hex) so the share card stays bound to the system:
//   canvas  = neutral[0]  #080808   (the wow-register page black)
//   ink     = text.primary #F5F5F5  (near-white, never pure white)
//   blue    = blue[500]   #2196F3   (rationed to the one truth: the underline)
const CANVAS = COLOR_PRIMITIVES.neutral[0];
const INK = TEXT.primary;
const INK_SECONDARY = TEXT.secondary;
const INK_TERTIARY = TEXT.tertiary;
// eslint-disable-next-line no-restricted-syntax -- edge-runtime ImageResponse needs a literal; this is INK (#F5F5F5) at 10%, not a new brand color
const HAIRLINE = "rgba(245, 245, 245, 0.10)";
const BLUE = COLOR_PRIMITIVES.blue[500];

const WIDTH = 1080;
const HEIGHT = 1350;

type Stat = { label: string; value: string };

/**
 * Parse the `stats` param: a JSON-encoded array of { label, value }.
 * Returns up to 3 well-formed stats. Anything malformed is dropped
 * silently — a missing/garbage stat is omitted, never shown as filler.
 */
function parseStats(raw: string | null): Stat[] {
  if (!raw) {
    return [];
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) {
    return [];
  }
  const stats: Stat[] = [];
  for (const item of parsed) {
    if (item && typeof item === "object") {
      const label = (item as { label?: unknown }).label;
      const value = (item as { value?: unknown }).value;
      if (typeof label === "string" && typeof value === "string") {
        const trimmedLabel = label.trim();
        const trimmedValue = value.trim();
        if (trimmedLabel && trimmedValue) {
          stats.push({
            label: trimmedLabel.slice(0, 40),
            value: trimmedValue.slice(0, 28),
          });
        }
      }
    }
    if (stats.length === 3) {
      break;
    }
  }
  return stats;
}

/** Clamp the register signal to 0..1; default to the warm/emerging end. */
function parseRegister(raw: string | null): number {
  if (raw === null) {
    return 0.3;
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    return 0.3;
  }
  return Math.min(1, Math.max(0, n));
}

export function GET(request: Request): ImageResponse {
  const url = new URL(request.url);
  const params = url.searchParams;

  const throughLineRaw = (params.get("throughLine") ?? "").trim();
  const throughLine = throughLineRaw.slice(0, 64);
  const stats = parseStats(params.get("stats"));
  const register = parseRegister(params.get("register"));

  const name = (params.get("name") ?? "").trim().slice(0, 40);
  const handleRaw = (params.get("handle") ?? "").trim().slice(0, 40);
  const handle = handleRaw.replace(/^@/, "");

  // Register-flex: emerging (low) = warm/fuller; established (high) =
  // understated/credible. We scale display size and the lead copy.
  // No motion to scale here — it's a static PNG — so register lands as
  // type scale + voice only.
  const established = register >= 0.6;
  const throughLineSize = established
    ? 76 // DISPLAY.lg-ish, plainer
    : 100; // DISPLAY.2xl-ish, fuller
  const leadCopy = established
    ? "What I'm building in Buffalo"
    : "Here's what I'm building in Buffalo";

  // First-person attribution: the builder posts this on the way out.
  const attribution = handle
    ? `buffaloprojects.com/b/${handle}`
    : "buffaloprojects.com";

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "96px 88px",
        background: CANVAS,
        color: INK,
        fontFamily: "Inter, system-ui, sans-serif",
      }}
    >
      {/* Top band: lead voice + (optional) name */}
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <span
          style={{
            fontSize: 30,
            color: INK_SECONDARY,
            lineHeight: 1.2,
          }}
        >
          {leadCopy}
        </span>
        {name ? (
          <span
            style={{
              fontSize: 24,
              color: INK_TERTIARY,
              lineHeight: 1.2,
            }}
          >
            {name}
          </span>
        ) : null}
      </div>

      {/* Center band: eyebrow → through-line → blue truth underline */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 28,
        }}
      >
        <span
          style={{
            fontSize: 22,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: INK_TERTIARY,
          }}
        >
          Your through-line
        </span>

        {throughLine ? (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span
              style={{
                fontSize: throughLineSize,
                fontWeight: 600,
                lineHeight: 1.05,
                color: INK,
                letterSpacing: "-0.01em",
              }}
            >
              {throughLine}
            </span>
            {/* The ONLY blue: a 2px underline under the through-line. */}
            <div
              style={{
                display: "flex",
                width: Math.min(
                  WIDTH - 176,
                  Math.max(120, throughLine.length * throughLineSize * 0.46),
                ),
                height: 4,
                marginTop: 22,
                background: BLUE,
                borderRadius: 2,
              }}
            />
          </div>
        ) : (
          // No through-line passed: render the eyebrow alone, no filler.
          <span
            style={{
              fontSize: established ? 64 : 80,
              fontWeight: 600,
              lineHeight: 1.05,
              color: INK,
            }}
          >
            A builder in Buffalo
          </span>
        )}
      </div>

      {/* Stats band: hairline-divided, number prominent, label beneath.
            Omit entirely when there are none — never a placeholder. */}
      <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
        {stats.length > 0 ? (
          <div
            style={{
              display: "flex",
              borderTop: `1px solid ${HAIRLINE}`,
              paddingTop: 36,
            }}
          >
            {stats.map((stat, index) => (
              <div
                key={`${stat.label}-${index}`}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  flex: 1,
                  paddingLeft: index === 0 ? 0 : 40,
                  borderLeft: index === 0 ? "none" : `1px solid ${HAIRLINE}`,
                }}
              >
                <span
                  style={{
                    fontSize: 52,
                    fontWeight: 600,
                    color: INK,
                    lineHeight: 1.0,
                  }}
                >
                  {stat.value}
                </span>
                <span
                  style={{
                    fontSize: 22,
                    color: INK_SECONDARY,
                    lineHeight: 1.2,
                  }}
                >
                  {stat.label}
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {/* Footer wordmark: product name in Sans, the record URL in
              Mono (machine data only). */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: `1px solid ${HAIRLINE}`,
            paddingTop: 32,
          }}
        >
          <span style={{ fontSize: 24, color: INK_SECONDARY }}>
            Buffalo Projects
          </span>
          <span
            style={{
              fontSize: 22,
              color: INK_TERTIARY,
              fontFamily: "'Geist Mono', ui-monospace, monospace",
            }}
          >
            {attribution.replace(/^https?:\/\//, "")}
          </span>
        </div>
      </div>
    </div>,
    {
      width: WIDTH,
      height: HEIGHT,
      headers: {
        "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=43200",
      },
    },
  );
}
