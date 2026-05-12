import { ImageResponse } from "next/og";

import { OG_THEME } from "@/lib/ogTheme";
import {
  getBuilderByHandle,
  getProjectById,
} from "@/services/acceleratorService";
import type { ProjectPrivacy } from "@/types/accelerator";
import { getSiteUrl } from "@/utils/env";

export const revalidate = 3600;

const baseUrl = getSiteUrl();

type PublicBuilder = NonNullable<
  Awaited<ReturnType<typeof getBuilderByHandle>>
>;
type PublicProject = NonNullable<Awaited<ReturnType<typeof getProjectById>>>;

function profilePrivacyOf(builder: PublicBuilder): ProjectPrivacy {
  return (
    builder.privacy ??
    ((builder as unknown as { profilePublic?: boolean }).profilePublic === false
      ? "private"
      : "public")
  );
}

function hasProfileToken(builder: PublicBuilder, token?: string) {
  return Boolean(
    token && builder.privacy === "link" && builder.shareToken === token,
  );
}

function hasProjectToken(project: PublicProject, token?: string) {
  return Boolean(token && project.shareToken === token);
}

function canViewProjectOg({
  builder,
  project,
  token,
}: {
  builder: PublicBuilder;
  project: PublicProject;
  token?: string;
}) {
  const profilePrivacy = profilePrivacyOf(builder);
  const projectIsPublic = project.privacy === "public";
  const projectTokenMatches = hasProjectToken(project, token);

  if (profilePrivacy === "public") {
    return projectIsPublic || projectTokenMatches;
  }

  if (profilePrivacy === "link") {
    return (
      (hasProfileToken(builder, token) && projectIsPublic) ||
      projectTokenMatches
    );
  }

  return projectTokenMatches;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ handle: string; projectId: string }> },
): Promise<ImageResponse> {
  const { handle, projectId } = await params;
  const token = new URL(request.url).searchParams.get("token") ?? undefined;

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
            background: OG_THEME.background.fallback,
            color: OG_THEME.text.primary,
            fontFamily: "Inter, system-ui, sans-serif",
          }}
        >
          <span style={{ fontSize: 48, fontWeight: 700 }}>
            Buffalo Projects
          </span>
          <span
            style={{
              fontSize: 24,
              color: OG_THEME.text.secondary,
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
    const builder = await getBuilderByHandle(handle, { includePrivate: true });
    if (!builder) {
      return fallback();
    }

    const project = await getProjectById(builder.uid, projectId);
    if (!project || !canViewProjectOg({ builder, project, token })) {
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
            background: OG_THEME.background.fallback,
            color: OG_THEME.text.primary,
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
                backgroundColor: OG_THEME.surface.glassStrong,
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
                  backgroundColor: OG_THEME.surface.accent,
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
                  color: OG_THEME.text.secondary,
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
                  backgroundColor: OG_THEME.surface.accent,
                  fontSize: 22,
                  color: OG_THEME.surface.accentText,
                }}
              >
                by {builder.name}
              </span>
              {project.githubRepoUrl && (
                <span
                  style={{
                    padding: "8px 18px",
                    borderRadius: "999px",
                    backgroundColor: OG_THEME.surface.glassStrong,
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
                    backgroundColor: OG_THEME.surface.glassStrong,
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
              color: OG_THEME.text.secondary,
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
