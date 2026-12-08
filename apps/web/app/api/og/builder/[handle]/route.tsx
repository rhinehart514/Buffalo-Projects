import { ImageResponse } from "next/og";

import { getBuilderByHandle } from "@/builders/service";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { OG_THEME, ogFonts } from "@/lib/ogTheme";
import { metaDescription } from "@/lib/searchSnippet";
import { getBuilderProjects } from "@/projects/repository";
import { getSiteUrl } from "@/utils/env";
import { getVouchesForBuilder } from "@/vouches/vouchService";

const baseUrl = getSiteUrl();
const PUBLIC_CACHE_CONTROL =
  "public, s-maxage=3600, stale-while-revalidate=43200";
// A token-bearing card describes a link-only profile: never share-cache it or
// let a crawler index it.
const PRIVATE_HEADERS = {
  "Cache-Control": CACHE_CONTROL.privateNoStore,
  "X-Robots-Tag": "noindex, nofollow",
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ handle: string }> },
): Promise<ImageResponse> {
  const { handle } = await params;
  const token =
    new URL(request.url).searchParams.get("token")?.trim() || undefined;
  const headers: Record<string, string> = token
    ? PRIVATE_HEADERS
    : { "Cache-Control": PUBLIC_CACHE_CONTROL };

  const fallback = async () =>
    new ImageResponse(
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          background: OG_THEME.background.fallback,
          color: OG_THEME.text.primary,
          fontFamily: OG_THEME.font.text,
        }}
      >
        <span
          style={{
            fontSize: 48,
            fontFamily: OG_THEME.font.title,
            fontWeight: OG_THEME.font.titleWeight,
          }}
        >
          Buffalo
        </span>
        <span
          style={{
            fontSize: 24,
            color: OG_THEME.text.secondary,
            marginTop: 16,
          }}
        >
          Builder Journey
        </span>
      </div>,
      { width: 1200, height: 630, headers, fonts: await ogFonts() },
    );

  if (!handle || !publicProfilesOpen()) {
    return fallback();
  }

  try {
    // The profile-level share token admits a link-only profile exactly as the
    // page does; projects still follow the public-only rule below.
    const builder = await getBuilderByHandle(
      handle,
      token ? { shareToken: token } : undefined,
    );
    if (!builder) {
      return fallback();
    }

    // Fetch additional data in parallel
    const [projects, vouches] = await Promise.all([
      getBuilderProjects(builder.uid).catch(() => []),
      getVouchesForBuilder(builder.uid).catch(() => []),
    ]);

    const visibleProjects = projects.filter(
      (p) =>
        p.privacy === "public" &&
        !(p.ownerPageHidden ?? []).includes(builder.uid),
    );
    const visibleProjectIds = new Set(
      visibleProjects.map((project) => project.id),
    );
    const projectCount = visibleProjects.length;
    const visibleVouches = vouches.filter(
      (vouch) =>
        vouch.completedAt &&
        vouch.text &&
        (!vouch.projectId || visibleProjectIds.has(vouch.projectId)),
    );
    const completedVouch = visibleVouches[0];

    const trackLabel = builder.track === "operator" ? "Operator" : "Builder";
    const cohortText = "Solo Builder";

    // Use oneLiner first, fall back to bio excerpt
    const subtitle =
      builder.oneLiner || (builder.bio ? builder.bio.slice(0, 100) : null);
    const tags = builder.tags.slice(0, 3);

    // Build stats array
    const stats: Array<{ label: string; value: string }> = [];
    if (projectCount > 0) {
      stats.push({
        label: projectCount === 1 ? "Project" : "Projects",
        value: String(projectCount),
      });
    }
    if (builder.metricLabel && builder.metricValue) {
      stats.push({ label: builder.metricLabel, value: builder.metricValue });
    }

    return new ImageResponse(
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: OG_THEME.background.profile,
          color: OG_THEME.text.primary,
          fontFamily: OG_THEME.font.text,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span
            style={{
              display: "inline-flex",
              padding: "10px 20px",
              borderRadius: "999px",
              backgroundColor: OG_THEME.surface.strong,
              border: `1px solid ${OG_THEME.surface.borderStrong}`,
              fontSize: 20,
              letterSpacing: "0.2em",
              textTransform: "uppercase",
              color: OG_THEME.text.secondary,
            }}
          >
            Buffalo Projects
          </span>
          <span
            style={{
              display: "inline-flex",
              padding: "10px 20px",
              borderRadius: "999px",
              backgroundColor: OG_THEME.surface.accent,
              border: `1px solid ${OG_THEME.surface.accentBorder}`,
              fontSize: 18,
              textTransform: "uppercase",
              color: OG_THEME.surface.accentText,
            }}
          >
            {trackLabel}
          </span>
        </div>

        {/* Main content */}
        <div style={{ display: "flex", gap: "40px", alignItems: "center" }}>
          {builder.avatarUrl ? (
            <img
              alt={`${builder.name} avatar`}
              src={builder.avatarUrl}
              width={140}
              height={140}
              style={{
                borderRadius: "20px",
                border: `2px solid ${OG_THEME.surface.borderStrong}`,
                objectFit: "cover",
              }}
            />
          ) : (
            <div
              style={{
                width: 140,
                height: 140,
                borderRadius: "20px",
                backgroundColor: OG_THEME.surface.accent,
                border: `2px solid ${OG_THEME.surface.accentBorder}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 56,
                fontFamily: OG_THEME.font.title,
                fontWeight: OG_THEME.font.titleWeight,
                color: OG_THEME.surface.accentText,
              }}
            >
              {builder.name.charAt(0).toUpperCase()}
            </div>
          )}

          {/* Name and details */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              flex: 1,
            }}
          >
            <h1
              style={{
                fontSize: 64,
                fontFamily: OG_THEME.font.title,
                fontWeight: OG_THEME.font.titleWeight,
                margin: 0,
                lineHeight: 1.1,
                color: OG_THEME.text.primary,
              }}
            >
              {builder.name.slice(0, 28)}
            </h1>
            {subtitle && (
              <p
                style={{
                  fontSize: 26,
                  color: OG_THEME.text.secondary,
                  margin: 0,
                  lineHeight: 1.3,
                }}
              >
                {metaDescription(subtitle, 90)}
              </p>
            )}

            {/* Tags row */}
            <div
              style={{
                display: "flex",
                gap: "10px",
                alignItems: "center",
                marginTop: "4px",
              }}
            >
              <span
                style={{
                  padding: "6px 14px",
                  borderRadius: "999px",
                  backgroundColor: OG_THEME.surface.accent,
                  fontSize: 18,
                  color: OG_THEME.surface.accentText,
                }}
              >
                {cohortText}
              </span>
              {tags.map((tag) => (
                <span
                  key={tag}
                  style={{
                    padding: "6px 14px",
                    borderRadius: "999px",
                    backgroundColor: OG_THEME.surface.strong,
                    fontSize: 18,
                    color: OG_THEME.text.secondary,
                  }}
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>

          {/* Stats column */}
          {stats.length > 0 && (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "16px",
                alignItems: "flex-end",
              }}
            >
              {stats.slice(0, 3).map((stat) => (
                <div
                  key={stat.label}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-end",
                  }}
                >
                  <span
                    style={{
                      fontSize: 36,
                      fontFamily: OG_THEME.font.title,
                      fontWeight: OG_THEME.font.titleWeight,
                      color: OG_THEME.text.primary,
                    }}
                  >
                    {stat.value}
                  </span>
                  <span style={{ fontSize: 16, color: OG_THEME.text.tertiary }}>
                    {stat.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Vouch quote */}
        {completedVouch && completedVouch.text && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              padding: "20px 24px",
              borderRadius: "16px",
              backgroundColor: OG_THEME.surface.elevated,
              border: `1px solid ${OG_THEME.card.border}`,
            }}
          >
            <span
              style={{
                display: "flex",
                flexWrap: "wrap",
                fontSize: 22,
                color: OG_THEME.text.secondary,
                fontStyle: "italic",
                lineHeight: 1.4,
              }}
            >
              &ldquo;{metaDescription(completedVouch.text, 140)}&rdquo;
            </span>
            {completedVouch.authorName && (
              <span
                style={{
                  color: OG_THEME.text.tertiary,
                  fontSize: 18,
                  marginTop: 8,
                }}
              >
                — {completedVouch.authorName}, not confirmed
              </span>
            )}
          </div>
        )}

        {/* Footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            color: OG_THEME.text.tertiary,
            fontSize: 20,
          }}
        >
          <span>Builder Profile</span>
          <span>{baseUrl.replace(/^https?:\/\//, "")}</span>
        </div>
      </div>,
      {
        width: 1200,
        height: 630,
        fonts: await ogFonts(),
        headers: token
          ? PRIVATE_HEADERS
          : {
              "Cache-Control":
                "public, s-maxage=86400, stale-while-revalidate=43200",
            },
      },
    );
  } catch (_err) {
    return fallback();
  }
}
