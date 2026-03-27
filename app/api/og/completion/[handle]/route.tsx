import { ImageResponse } from "next/og";

import {
  getBuilderByHandle,
  getMilestones,
} from "@/services/acceleratorService";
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
        <span style={{ fontSize: 48, fontWeight: 700 }}>Buffalo Projects</span>
        <span
          style={{
            fontSize: 24,
            color: "rgba(241,245,249,0.6)",
            marginTop: 16,
          }}
        >
          Completion Card
        </span>
      </div>,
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

    const milestones = await getMilestones(builder.uid);
    const milestoneCount = milestones.length;
    const projectTitle = builder.projectTitle || "Untitled Project";

    const cohortDisplay = builder.cohort
      ? builder.cohort
          .replace(/-/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase())
      : "Solo Builder";

    // Use the last milestone date as completion date, or fall back to lastActiveAt
    const completionDate = (() => {
      if (milestones.length > 0) {
        const sorted = [...milestones].sort((a, b) => b.week - a.week);
        const last = sorted[0]?.submittedAt;
        if (last) {
          const d =
            last instanceof Date ? last : new Date(last as unknown as string);
          if (!isNaN(d.getTime())) {
            return d.toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            });
          }
        }
      }
      return null;
    })();

    return new ImageResponse(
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
        {/* Top bar */}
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
              backgroundColor: "rgba(255,255,255,0.08)",
              fontSize: 24,
              letterSpacing: "0.28em",
              textTransform: "uppercase",
            }}
          >
            Buffalo Projects
          </span>
          <span
            style={{
              display: "inline-flex",
              padding: "10px 24px",
              borderRadius: "999px",
              backgroundColor: "rgba(34, 197, 94, 0.18)",
              fontSize: 22,
              color: "rgba(134, 239, 172, 1)",
              fontWeight: 600,
            }}
          >
            Completed
          </span>
        </div>

        {/* Center content */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <h1
            style={{
              fontSize: 64,
              fontWeight: 700,
              margin: 0,
              lineHeight: 1.1,
            }}
          >
            {builder.name.slice(0, 40)}
          </h1>
          <p
            style={{
              fontSize: 30,
              color: "rgba(241,245,249,0.7)",
              margin: 0,
            }}
          >
            {projectTitle.slice(0, 70)}
          </p>

          <div
            style={{
              display: "flex",
              gap: "16px",
              alignItems: "center",
              marginTop: "8px",
            }}
          >
            <span
              style={{
                padding: "8px 18px",
                borderRadius: "999px",
                backgroundColor: "rgba(59, 130, 246, 0.15)",
                fontSize: 22,
                color: "rgba(96, 165, 250, 1)",
              }}
            >
              {cohortDisplay}
            </span>
            <span
              style={{
                padding: "8px 18px",
                borderRadius: "999px",
                backgroundColor: "rgba(255,255,255,0.08)",
                fontSize: 22,
              }}
            >
              {milestoneCount} milestone{milestoneCount !== 1 ? "s" : ""}
            </span>
            {completionDate && (
              <span
                style={{
                  padding: "8px 18px",
                  borderRadius: "999px",
                  backgroundColor: "rgba(255,255,255,0.08)",
                  fontSize: 22,
                }}
              >
                {completionDate}
              </span>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            color: "rgba(241,245,249,0.78)",
            fontSize: 24,
          }}
        >
          <span>Completion Card</span>
          <span>{baseUrl.replace(/^https?:\/\//, "")}</span>
        </div>
      </div>,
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
