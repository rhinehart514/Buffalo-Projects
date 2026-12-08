import { ImageResponse } from "next/og";

import { CACHE_CONTROL } from "@/lib/http/cache";
import { OG_THEME } from "@/lib/ogTheme";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import { metaDescription } from "@/lib/searchSnippet";
import { STAGE_WORDS, type ProjectPage } from "@/projectRecord/publicRead";

const PUBLIC_CACHE_CONTROL =
  "public, s-maxage=3600, stale-while-revalidate=43200";

const SIZE = { width: 1200, height: 630 } as const;
const FONT = "General Sans, system-ui, sans-serif";

function fallback() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        background: OG_THEME.background.fallback,
        color: OG_THEME.text.primary,
        fontFamily: FONT,
      }}
    >
      <span style={{ fontSize: 48, fontWeight: 700 }}>Buffalo Projects</span>
    </div>,
    { ...SIZE, headers: { "Cache-Control": CACHE_CONTROL.privateNoStore } },
  );
}

const pill = {
  display: "flex",
  padding: "10px 22px",
  borderRadius: "999px",
  fontSize: 24,
} as const;

/** The share image for a public project, from what any visitor can read. */
export function createProjectOgHandler(
  read: (handle: string, projectId: string) => Promise<ProjectPage | null>,
) {
  return async function GET(
    _request: Request,
    { params }: { params: Promise<{ handle: string; projectId: string }> },
  ): Promise<ImageResponse> {
    const { handle, projectId } = await params;
    const page = await read(handle, projectId).catch(() => null);
    if (!page) {
      return fallback();
    }
    const { builder, project } = page;
    const newest = project.lines[0];
    const sources = [...new Set(project.sources.map((s) => s.kind))];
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
          fontFamily: FONT,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span
            style={{
              ...pill,
              backgroundColor: OG_THEME.surface.strong,
              letterSpacing: "0.2em",
              textTransform: "uppercase",
            }}
          >
            Buffalo Projects
          </span>
          <span
            style={{
              ...pill,
              backgroundColor: OG_THEME.surface.accent,
              color: OG_THEME.surface.accentText,
              fontWeight: 700,
            }}
          >
            {STAGE_WORDS[project.stage]}
          </span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <h1
            style={{
              fontSize: 68,
              fontWeight: 700,
              margin: 0,
              lineHeight: 1.1,
            }}
          >
            {project.name.slice(0, 60)}
          </h1>
          {project.description ? (
            <p
              style={{
                fontSize: 30,
                color: OG_THEME.text.secondary,
                margin: 0,
                lineHeight: 1.4,
              }}
            >
              {metaDescription(project.description, 120)}
            </p>
          ) : null}
          {newest ? (
            <p
              style={{ fontSize: 24, color: OG_THEME.text.tertiary, margin: 0 }}
            >
              {`${newest.title.slice(0, 80)} · ${newest.at.slice(0, 10)}`}
            </p>
          ) : null}
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            color: OG_THEME.text.secondary,
            fontSize: 24,
          }}
        >
          <span>{`by ${builder.name}${sources.length ? ` · ${sources.join(", ")}` : ""}`}</span>
          <span>{`${PUBLIC_SITE_URL.replace(/^https?:\/\//u, "")}${project.path}`}</span>
        </div>
      </div>,
      { ...SIZE, headers: { "Cache-Control": PUBLIC_CACHE_CONTROL } },
    );
  };
}
