import type { RecordStage } from "@buffalo/schema";

import { labelBadge } from "@/lib/badgeSvg";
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

/** A README badge: "Stage" on the left, the Stage on the right, titled for Buffalo Projects. */
export function stageBadge(stage: RecordStage): string {
  const value = STAGE_WORDS[stage];
  return labelBadge({
    label: "Stage",
    value,
    color: STAGE_COLOR[stage],
    title: `Stage: ${value} on Buffalo Projects`,
  });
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
