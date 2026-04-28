import { ImageResponse } from "next/og";

import {
  getBuilderByHandle,
  getProjectById,
} from "@/services/acceleratorService";
import { getSiteUrl } from "@/utils/env";

export const revalidate = 3600;

const baseUrl = getSiteUrl();

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ handle: string; projectId: string }> },
): Promise<ImageResponse> {
  const { handle, projectId } = await params;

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
          <span style={{ fontSize: 48, fontWeight: 700 }}>
            Buffalo Projects
          </span>
          <span
            style={{
              fontSize: 24,
              color: "rgba(241,245,249,0.6)",
              marginTop: 16,
            }}
          >
            Project
          </span>
        </div>
      ),
      { width: 1200, height: 630 },
    );

  if (!handle || !projectId) {
    return fallback();
  }

  try {
    const builder = await getBuilderByHandle(handle);
    if (!builder) {
      return fallback();
    }

    const project = await getProjectById(builder.uid, projectId);
    if (!project || project.privacy === "private") {
      return fallback();
    }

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
          {/* Header */}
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
            {project.metricValue && project.metricLabel && (
              <span
                style={{
                  display: "inline-flex",
                  padding: "10px 20px",
                  borderRadius: "999px",
                  backgroundColor: "rgba(59, 130, 246, 0.18)",
                  fontSize: 20,
                }}
              >
                {project.metricValue} {project.metricLabel}
              </span>
            )}
          </div>

          {/* Main content */}
          <div
            style={{ display: "flex", flexDirection: "column", gap: "20px" }}
          >
            <h1
              style={{
                fontSize: 64,
                fontWeight: 700,
                margin: 0,
                lineHeight: 1.1,
              }}
            >
              {project.title.slice(0, 50)}
            </h1>
            {project.description && (
              <p
                style={{
                  fontSize: 28,
                  color: "rgba(241,245,249,0.7)",
                  margin: 0,
                  lineHeight: 1.4,
                }}
              >
                {project.description.slice(0, 120)}
                {project.description.length > 120 ? "..." : ""}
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
                by {builder.name}
              </span>
              {project.githubRepoUrl && (
                <span
                  style={{
                    padding: "8px 18px",
                    borderRadius: "999px",
                    backgroundColor: "rgba(255,255,255,0.08)",
                    fontSize: 22,
                  }}
                >
                  GitHub
                </span>
              )}
              {project.projectUrl && (
                <span
                  style={{
                    padding: "8px 18px",
                    borderRadius: "999px",
                    backgroundColor: "rgba(255,255,255,0.08)",
                    fontSize: 22,
                  }}
                >
                  Live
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
            <span>Project</span>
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
