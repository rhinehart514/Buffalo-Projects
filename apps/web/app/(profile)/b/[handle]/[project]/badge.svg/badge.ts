import type { RecordStage } from "@buffalo/schema";

import { STAGE_WORDS, type ProjectPage } from "@/projectRecord/publicRead";
import { FOUNDATIONS } from "@/tokens/foundations";

/** Stage colors on a badge: quiet for an idea, the live blue once it answers. */
const STAGE_COLOR: Readonly<Record<RecordStage, string>> = {
  idea: FOUNDATIONS.ink3,
  building: FOUNDATIONS.ink2,
  live: FOUNDATIONS.action,
  used: FOUNDATIONS.action,
  paid: FOUNDATIONS.action,
};

/** Verdana 11px widths are close to 7px a character; shields uses the same rule. */
const width = (text: string) => Math.round(text.length * 6.6 + 20);

function escape(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** A README badge: "Stage" on the left, the Stage on the right, titled for Buffalo Projects. */
export function stageBadge(stage: RecordStage): string {
  const label = "Stage";
  const value = STAGE_WORDS[stage];
  const left = width(label);
  const right = width(value);
  const total = left + right;
  const title = escape(`Stage: ${value} on Buffalo Projects`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="20" role="img" aria-label="${title}"><title>${title}</title><linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient><clipPath id="r"><rect width="${total}" height="20" rx="3" fill="${FOUNDATIONS.inverse}"/></clipPath><g clip-path="url(#r)"><rect width="${left}" height="20" fill="${FOUNDATIONS.ink}"/><rect x="${left}" width="${right}" height="20" fill="${STAGE_COLOR[stage]}"/><rect width="${total}" height="20" fill="url(#s)"/></g><g fill="${FOUNDATIONS.inverse}" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11"><text x="${left / 2}" y="14">${escape(label)}</text><text x="${left + right / 2}" y="14">${escape(value)}</text></g></svg>`;
}

/** The markdown an owner pastes into a README. */
export function badgeMarkdown(pageUrl: string): string {
  return `[![Buffalo Projects](${pageUrl}/badge.svg)](${pageUrl})`;
}

/** GET /b/{handle}/{project}/badge.svg: public projects only, cached an hour. */
export function createBadgeHandler(
  read: (handle: string, projectId: string) => Promise<ProjectPage | null>,
) {
  return async function GET(
    _request: Request,
    { params }: { params: Promise<{ handle: string; project: string }> },
  ) {
    const { handle, project } = await params;
    const page = await read(handle, project).catch(() => null);
    if (!page || page.project.visibility !== "public") {
      return new Response("Not found", {
        status: 404,
        headers: { "Cache-Control": "public, max-age=300" },
      });
    }
    return new Response(stageBadge(page.project.stage), {
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  };
}
