import { ImageResponse } from "next/og";

import { CACHE_CONTROL } from "@/lib/http/cache";
import { OG_THEME } from "@/lib/ogTheme";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import { metaDescription } from "@/lib/searchSnippet";
import {
  STAGE_WORDS,
  type BuilderMoved,
  type BuilderPage,
} from "@/projectRecord/publicRead";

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

/** The share image for a builder page: who, and their public projects with Stage. */
export function createBuilderOgHandler(
  read: (handle: string) => Promise<BuilderPage | BuilderMoved | null>,
) {
  return async function GET(
    _request: Request,
    { params }: { params: Promise<{ handle: string }> },
  ): Promise<ImageResponse> {
    const { handle } = await params;
    const page = await read(handle).catch(() => null);
    if (!page || "movedTo" in page) {
      return fallback();
    }
    const { builder } = page;
    const projects = page.projects.slice(0, 3);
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
          fontFamily: FONT,
        }}
      >
        <span
          style={{
            display: "flex",
            fontSize: 20,
            letterSpacing: "0.2em",
            textTransform: "uppercase",
            color: OG_THEME.text.secondary,
          }}
        >
          Buffalo Projects
        </span>
        <div style={{ display: "flex", gap: "40px", alignItems: "center" }}>
          {builder.avatarUrl ? (
            <img
              alt=""
              src={builder.avatarUrl}
              width={140}
              height={140}
              style={{ borderRadius: "999px" }}
            />
          ) : null}
          <div
            style={{ display: "flex", flexDirection: "column", gap: "12px" }}
          >
            <h1 style={{ fontSize: 64, fontWeight: 700, margin: 0 }}>
              {builder.name.slice(0, 40)}
            </h1>
            {builder.bio ? (
              <p
                style={{
                  fontSize: 28,
                  color: OG_THEME.text.secondary,
                  margin: 0,
                }}
              >
                {metaDescription(builder.bio, 100)}
              </p>
            ) : null}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {projects.map((project) => (
            <div
              key={project.id}
              style={{ display: "flex", gap: "16px", fontSize: 26 }}
            >
              <span
                style={{
                  display: "flex",
                  padding: "4px 14px",
                  borderRadius: "999px",
                  backgroundColor: OG_THEME.surface.accent,
                  color: OG_THEME.surface.accentText,
                  fontSize: 20,
                }}
              >
                {STAGE_WORDS[project.stage]}
              </span>
              <span>{project.name.slice(0, 50)}</span>
            </div>
          ))}
          <span
            style={{
              display: "flex",
              fontSize: 22,
              color: OG_THEME.text.tertiary,
            }}
          >
            {`${PUBLIC_SITE_URL.replace(/^https?:\/\//u, "")}${builder.path}`}
          </span>
        </div>
      </div>,
      { ...SIZE, headers: { "Cache-Control": PUBLIC_CACHE_CONTROL } },
    );
  };
}
