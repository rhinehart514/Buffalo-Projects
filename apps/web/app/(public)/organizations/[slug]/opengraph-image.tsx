import { ImageResponse } from "next/og";

import { OG_THEME } from "@/lib/ogTheme";
import { shareImageCache } from "@/lib/shareCard";
import { findPublicOrganization } from "@/organizations/capabilities";
import { organizationDescription } from "@/organizations/summary";

export const runtime = "nodejs";
export const alt = "Organization on Buffalo Projects";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
// As long as the page beside it (page.tsx `revalidate`).
const CACHE_SECONDS = 300;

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
        Buffalo Projects · Organization
      </span>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <h1
          style={{ fontSize: 76, fontWeight: 700, margin: 0, lineHeight: 1.05 }}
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
            <strong>{count.toLocaleString("en-US")}</strong>
            <span style={{ color: OG_THEME.text.tertiary }}>
              {count === 1 ? label : `${label}s`}
            </span>
          </span>
        ))}
      </div>
    </div>,
    {
      ...size,
      // The stand-in for a failed read or an unknown address is never kept.
      headers: projection ? shareImageCache(CACHE_SECONDS) : undefined,
    },
  );
}
