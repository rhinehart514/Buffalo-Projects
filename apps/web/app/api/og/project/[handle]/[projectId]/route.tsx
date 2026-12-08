import { ImageResponse } from "next/og";

import { getBuilderByHandle } from "@/builders/service";
import {
  resolveBuilderPrivacy,
  type BuilderPrivacy,
} from "@/domain/builderPrivacy";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { OG_THEME, ogFonts } from "@/lib/ogTheme";
import { metaDescription } from "@/lib/searchSnippet";
import {
  getProjectById,
  isProjectVisibleOnBuilderPage,
} from "@/projects/repository";
import { hasActiveProjectShareToken } from "@/projects/visibility";
import { getSiteUrl } from "@/utils/env";

const baseUrl = getSiteUrl();
const PRIVATE_CACHE_CONTROL = CACHE_CONTROL.privateNoStore;
const PUBLIC_CACHE_CONTROL =
  "public, s-maxage=86400, stale-while-revalidate=43200";

type PublicBuilder = NonNullable<
  Awaited<ReturnType<typeof getBuilderByHandle>>
>;
type PublicProject = NonNullable<Awaited<ReturnType<typeof getProjectById>>>;

function profilePrivacyOf(builder: PublicBuilder): BuilderPrivacy {
  return resolveBuilderPrivacy(
    builder.privacy,
    (builder as unknown as { profilePublic?: boolean }).profilePublic,
  );
}

function hasProfileToken(builder: PublicBuilder, token?: string) {
  return Boolean(
    token && builder.privacy === "link" && builder.shareToken === token,
  );
}

function hasProjectToken(project: PublicProject, token?: string) {
  return hasActiveProjectShareToken(project, token);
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
  const requestUrl = new URL(request.url);
  const hasTokenParameter = requestUrl.searchParams.has("token");
  const token = requestUrl.searchParams.get("token") ?? undefined;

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
      </div>,
      {
        width: 1200,
        height: 630,
        fonts: await ogFonts(),
        headers: { "Cache-Control": PRIVATE_CACHE_CONTROL },
      },
    );

  if (!handle || !projectId || !publicProfilesOpen()) {
    return fallback();
  }

  try {
    const builder = await getBuilderByHandle(handle, { includePrivate: true });
    if (!builder) {
      return fallback();
    }

    const project = await getProjectById(builder.uid, projectId);
    if (
      !project ||
      !isProjectVisibleOnBuilderPage(project, builder.uid) ||
      !canViewProjectOg({ builder, project, token })
    ) {
      return fallback();
    }

    const publiclyCacheable =
      !hasTokenParameter &&
      profilePrivacyOf(builder) === "public" &&
      project.privacy === "public";

    return new ImageResponse(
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
          fontFamily: OG_THEME.font.text,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span
            style={{
              display: "inline-flex",
              padding: "10px 20px",
              borderRadius: "999px",
              backgroundColor: OG_THEME.surface.strong,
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
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <h1
            style={{
              fontSize: 64,
              fontFamily: OG_THEME.font.title,
              fontWeight: OG_THEME.font.titleWeight,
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
              {metaDescription(project.description, 120)}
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
                  backgroundColor: OG_THEME.surface.strong,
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
                  backgroundColor: OG_THEME.surface.strong,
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
      </div>,
      {
        width: 1200,
        height: 630,
        fonts: await ogFonts(),
        headers: {
          "Cache-Control": publiclyCacheable
            ? PUBLIC_CACHE_CONTROL
            : PRIVATE_CACHE_CONTROL,
        },
      },
    );
  } catch (_err) {
    return fallback();
  }
}
