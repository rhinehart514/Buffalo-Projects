import { ImageResponse } from "next/og";

import { OG_THEME, ogFonts } from "@/lib/ogTheme";
import { liveOpenJobsSummary } from "@/reports/openJobsDataLive";
import { formatBuffaloDate } from "@/time/buffaloDate";

export const alt = "Buffalo Jobs Data: Western New York job postings, open";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

export default async function Image() {
  const { live, history } = liveOpenJobsSummary();
  const pay = Math.round(
    (live.payPosted.count / Math.max(live.payPosted.of, 1)) * 100,
  );
  const stats = [
    [live.jobs.toLocaleString("en-US"), "jobs listed today"],
    [history.postings.toLocaleString("en-US"), "postings tracked"],
    [`${pay}%`, "state the pay"],
  ] as const;
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px 72px",
        background: OG_THEME.background.profile,
        color: OG_THEME.text.primary,
        fontFamily: OG_THEME.font.text,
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
        Buffalo Projects · Daily since {formatBuffaloDate(history.since)}
      </span>
      <h1
        style={{
          fontSize: 76,
          fontFamily: OG_THEME.font.title,
          fontWeight: OG_THEME.font.titleWeight,
          margin: 0,
          lineHeight: 1.05,
          maxWidth: 940,
        }}
      >
        Buffalo Jobs Data
      </h1>
      <div style={{ display: "flex", gap: 56 }}>
        {stats.map(([value, label]) => (
          <div key={label} style={{ display: "flex", flexDirection: "column" }}>
            <strong
              style={{
                fontSize: 60,
                lineHeight: 1,
                fontFamily: OG_THEME.font.title,
                fontWeight: OG_THEME.font.titleWeight,
              }}
            >
              {value}
            </strong>
            <span
              style={{
                fontSize: 26,
                marginTop: 8,
                color: OG_THEME.text.tertiary,
              }}
            >
              {label}
            </span>
          </div>
        ))}
      </div>
    </div>,
    { ...size, fonts: await ogFonts() },
  );
}
