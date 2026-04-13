import { ImageResponse } from "next/og";

import { getBuilderByHandle } from "@/services/acceleratorService";
import { getSiteUrl } from "@/utils/env";

export const revalidate = 3600;

const baseUrl = getSiteUrl();

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ handle: string }> },
): Promise<ImageResponse> {
  const { handle } = await params;

  const fallback = () =>
    new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            background:
              "linear-gradient(135deg, #10121A 0%, #11192D 55%, #10121A 100%)",
            color: "#F8FAFC",
            fontFamily: "Inter, system-ui, sans-serif",
          }}
        >
          <span style={{ fontSize: 48, fontWeight: 700 }}>Buffalo</span>
          <span
            style={{
              fontSize: 24,
              color: "rgba(241,245,249,0.6)",
              marginTop: 16,
            }}
          >
            Builder Journey
          </span>
        </div>
      ),
      { width: 1200, height: 630 },
    );

  if (!handle) {
    return fallback();
  }

  try {
    const builder = await getBuilderByHandle(handle);
    if (!builder) {
      return fallback();
    }

    const trackLabel = builder.track === "operator" ? "Operator" : "Builder";
    const cohortText = builder.cohort
      ? builder.cohort
          .replace(/-/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase())
      : builder.currentWeek
        ? `Week ${builder.currentWeek} of 5`
        : "Solo Builder";
    const subtitle = builder.oneLiner || builder.projectTitle;
    const tags = builder.tags.slice(0, 3);

    return new ImageResponse(
      (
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
              Buffalo
            </span>
            <span
              style={{
                display: "inline-flex",
                padding: "10px 20px",
                borderRadius: "999px",
                backgroundColor: "rgba(59, 130, 246, 0.18)",
                fontSize: 20,
                textTransform: "uppercase",
              }}
            >
              {trackLabel} Track
            </span>
          </div>

          <div
            style={{ display: "flex", flexDirection: "column", gap: "20px" }}
          >
            <h1
              style={{
                fontSize: 68,
                fontWeight: 700,
                margin: 0,
                lineHeight: 1.05,
              }}
            >
              {builder.name.slice(0, 40)}
            </h1>
            {subtitle && (
              <p
                style={{
                  fontSize: 32,
                  color: "rgba(241,245,249,0.7)",
                  margin: 0,
                }}
              >
                {subtitle.slice(0, 80)}
              </p>
            )}

            <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
              <span
                style={{
                  padding: "8px 18px",
                  borderRadius: "999px",
                  backgroundColor: "rgba(59, 130, 246, 0.15)",
                  fontSize: 22,
                  color: "rgba(96, 165, 250, 1)",
                }}
              >
                {cohortText}
              </span>
              {tags.map((tag) => (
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
            <span>Project Page</span>
            <span>{baseUrl.replace(/^https?:\/\//, "")}</span>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
        headers: {
          "Cache-Control":
            "public, s-maxage=86400, stale-while-revalidate=43200",
        },
      },
    );
  } catch (_err) {
    return fallback();
  }
}
