import { ImageResponse } from "next/og";

import { OG_THEME, ogFonts } from "@/lib/ogTheme";
import { findPublicOrganization } from "@/organizations/capabilities";
import { organizationDescription } from "@/organizations/summary";

export const runtime = "nodejs";
export const alt = "Organization on Buffalo Projects";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function clip(value: string, length: number): string {
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}

export default async function OrganizationImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const found = await findPublicOrganization({ idOrSlug: slug }).catch(
    (error) => {
      console.warn("[organizations] image record unavailable", slug, error);
      return null;
    },
  );
  const projection = found?.projection ?? null;
  const counts = projection
    ? [
        { count: projection.events.length, label: "upcoming event" },
        { count: projection.jobs.length, label: "open role" },
      ].filter(({ count }) => count > 0)
    : [];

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
        Buffalo Projects · Organization
      </span>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <h1
          style={{
            fontSize: 76,
            fontFamily: OG_THEME.font.title,
            fontWeight: OG_THEME.font.titleWeight,
            margin: 0,
            lineHeight: 1.05,
          }}
        >
          {clip(projection?.organization.displayName ?? "Buffalo Projects", 48)}
        </h1>
        {projection ? (
          <p
            style={{
              fontSize: 30,
              lineHeight: 1.35,
              margin: 0,
              color: OG_THEME.text.secondary,
            }}
          >
            {clip(organizationDescription(projection), 150)}
          </p>
        ) : null}
      </div>
      <div style={{ display: "flex", gap: 40, fontSize: 28 }}>
        {counts.map(({ count, label }) => (
          <span key={label} style={{ display: "flex", gap: 12 }}>
            <strong
              style={{
                fontFamily: OG_THEME.font.title,
                fontWeight: OG_THEME.font.titleWeight,
              }}
            >
              {count.toLocaleString("en-US")}
            </strong>
            <span style={{ color: OG_THEME.text.tertiary }}>
              {count === 1 ? label : `${label}s`}
            </span>
          </span>
        ))}
      </div>
    </div>,
    { ...size, fonts: await ogFonts() },
  );
}
