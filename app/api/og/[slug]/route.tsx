import { ImageResponse } from "next/og";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { firebaseDatabase } from "@/services/firebaseDatabase";
import { getSiteUrl } from "@/utils/env";

export const runtime = "edge";
export const revalidate = 3600;

const cardWidth = 1200;
const cardHeight = 630;
const baseUrl = getSiteUrl();

const buildOgImage = (
  {
    title,
    description,
    stage,
    tags,
  }: {
    title: string;
    description: string;
    stage?: string;
    tags?: string[];
  },
  init: {
    status?: number;
    headers?: Record<string, string>;
  } = {},
): ImageResponse => {
  const safeTitle = title.slice(0, 80);
  const safeDescription =
    description.length > 160
      ? `${description.slice(0, 157)}…`
      : description;
  const displayTags =
    tags?.filter((tag) => tag.trim().length > 0).slice(0, 3) ?? [];

  const markup = (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "60px",
        background:
          "linear-gradient(135deg, #10121A 0%, #11192D 55%, #10121A 100%)",
        color: "#F8FAFC",
        fontFamily: "Inter, system-ui, sans-serif",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <span
          style={{
            display: "inline-flex",
            padding: "10px 20px",
            borderRadius: "999px",
            backgroundColor: "rgba(255,255,255,0.08)",
            fontSize: 24,
            letterSpacing: "0.28em",
            textTransform: "uppercase",
          }}
        >
          Buffalo Projects
        </span>
        {stage ? (
          <span
            style={{
              display: "inline-flex",
              padding: "10px 20px",
              borderRadius: "999px",
              backgroundColor: "rgba(168, 85, 247, 0.18)",
              fontSize: 20,
              textTransform: "uppercase",
            }}
          >
            {stage}
          </span>
        ) : null}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        <h1
          style={{
            fontSize: 68,
            fontWeight: 700,
            margin: 0,
            lineHeight: 1.05,
          }}
        >
          {safeTitle}
        </h1>
        <p
          style={{
            fontSize: 28,
            color: "rgba(241,245,249,0.85)",
            maxWidth: "820px",
            margin: 0,
          }}
        >
          {safeDescription}
        </p>

        {displayTags.length > 0 ? (
          <div style={{ display: "flex", gap: "12px" }}>
            {displayTags.map((tag) => (
              <span
                key={tag}
                style={{
                  padding: "8px 18px",
                  borderRadius: "999px",
                  backgroundColor: "rgba(255,255,255,0.08)",
                  fontSize: 22,
                }}
              >
                #{tag}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          color: "rgba(241,245,249,0.78)",
          fontSize: 24,
        }}
      >
        <span>🦬 Building in public from Buffalo</span>
        <span>{baseUrl.replace(/^https?:\/\//, "")}</span>
      </div>
    </div>
  );

  return new ImageResponse(markup, {
    width: cardWidth,
    height: cardHeight,
    headers: {
      "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=43200",
      ...(init.headers ?? {}),
    },
    status: init.status ?? 200,
  });
};

export async function GET(
  request: Request,
  { params }: { params: { slug: string } },
): Promise<ImageResponse> {
  const { slug } = params;

  // Only enforce rate limiting if Upstash is configured and at runtime (not during builds)
  const hasUpstash = !!process.env["UPSTASH_REDIS_REST_URL"] && !!process.env["UPSTASH_REDIS_REST_TOKEN"];

  if (hasUpstash) {
    try {
      const rateCheck = await enforceApiRateLimit(
        request,
        slug ? `og:${slug}` : "og:root",
      );

      if (!rateCheck.allowed) {
        const retryAfterSeconds = rateCheck.reset
          ? Math.max(Math.ceil((rateCheck.reset - Date.now()) / 1000), 1)
          : 60;

        return buildOgImage(
          {
            title: "Buffalo Projects",
            description: "Hold up—preview requests are coming in fast. Try again soon.",
          },
          {
            status: 429,
            headers: {
              "Retry-After": retryAfterSeconds.toString(),
              "X-RateLimit-Limit": rateCheck.limit?.toString() ?? "",
              "X-RateLimit-Remaining": "0",
              ...(rateCheck.reset
                ? {
                    "X-RateLimit-Reset": Math.ceil(
                      rateCheck.reset / 1000,
                    ).toString(),
                  }
                : {}),
            },
          },
        );
      }
    } catch (rateLimitError) {
      // Rate limiting failed (likely during build or with incomplete request object)
      // Log and continue without rate limiting
      console.warn("Rate limiting check failed, continuing without it:", rateLimitError);
    }
  }

  if (!slug) {
    return buildOgImage({
      title: "Buffalo Projects",
      description: "Discover Buffalo’s builders in public.",
    });
  }

  try {
    const workspace = await firebaseDatabase.getPublicWorkspaceBySlug(slug);

    if (!workspace) {
      return buildOgImage({
        title: "Buffalo Projects",
        description: "This public workspace could not be found.",
      });
    }

    return buildOgImage({
      title: workspace.projectName || "Buffalo Project",
      description:
        workspace.description ||
        workspace.projectDescription ||
        "Follow every pivot, experiment, and milestone from Buffalo’s builders.",
      ...(workspace.stage ? { stage: workspace.stage } : {}),
      ...(workspace.tags ? { tags: workspace.tags } : {}),
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error("Failed to generate OG image", reason);
    return buildOgImage({
      title: "Buffalo Projects",
      description: "Follow Buffalo’s builders in public.",
    });
  }
}
