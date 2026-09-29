import { ImageResponse } from "next/og";

import { OG_THEME } from "@/lib/ogTheme";
import type { JobsEdition } from "@/reports/jobsEdition";

export const JOBS_EDITION_IMAGE_SIZE = { width: 1200, height: 630 };

export function jobsEditionImage(edition: JobsEdition): ImageResponse {
  const stats = [
    [edition.openings.toLocaleString("en-US"), "openings"],
    [String(edition.employerCount), "employers"],
    [String(edition.sourceCount), "sources checked"],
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
        fontFamily: "General Sans, system-ui, sans-serif",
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
        Buffalo Projects · {edition.monthLabel} jobs report
      </span>
      <h1
        style={{ fontSize: 76, fontWeight: 700, margin: 0, lineHeight: 1.05 }}
      >
        Buffalo and WNY jobs snapshot
      </h1>
      <div style={{ display: "flex", gap: 56 }}>
        {stats.map(([value, label]) => (
          <div key={label} style={{ display: "flex", flexDirection: "column" }}>
            <strong style={{ fontSize: 64, lineHeight: 1 }}>{value}</strong>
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
    JOBS_EDITION_IMAGE_SIZE,
  );
}
