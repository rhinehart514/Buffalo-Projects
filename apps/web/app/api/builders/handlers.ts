import { CACHE_CONTROL } from "@/lib/http/cache";
import { rateLimitResponse } from "@/lib/http/limiterVerdict";
import { jsonResponse } from "@/lib/http/response";
import { publicPageUrl } from "@/lib/publicPages";
import {
  cardOf,
  type BuilderCard,
  type BuilderMoved,
  type BuilderPage,
} from "@/projectRecord/publicRead";
import { logger } from "@/utils/logger";

const PUBLIC_CACHE = "public, max-age=300, s-maxage=300";

export interface BuildersApiDeps {
  readonly limit: (request: Request) => Promise<{
    allowed: boolean;
    response?: Response;
  }>;
  readonly readBuilder: (
    handle: string,
  ) => Promise<BuilderPage | BuilderMoved | null>;
  readonly listBuilders: (opts: {
    limit: number;
    cursor?: string;
  }) => Promise<{ builders: BuilderCard[]; nextCursor: string | null }>;
}

/** GET /api/builders/{handle}: what any visitor sees on /b/{handle}, as data. */
export function createBuilderHandler(deps: BuildersApiDeps) {
  return async function GET(
    request: Request,
    { params }: { params: Promise<{ handle: string }> },
  ) {
    const rejected = rateLimitResponse(await deps.limit(request));
    if (rejected) {
      return rejected;
    }
    const { handle } = await params;
    const page = await deps.readBuilder(handle);
    if (!page) {
      return jsonResponse(
        { error: "Builder not found" },
        {
          status: 404,
          headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
        },
      );
    }
    if ("movedTo" in page) {
      return jsonResponse(
        { movedTo: page.movedTo },
        {
          status: 308,
          headers: {
            Location: publicPageUrl(
              `/api/builders/${encodeURIComponent(page.movedTo)}`,
            ),
          },
        },
      );
    }
    const { builder } = page;
    return jsonResponse(
      {
        builder: {
          handle: builder.handle,
          name: builder.name,
          bio: builder.bio,
          avatarUrl: builder.avatarUrl,
          links: builder.links,
          contact: builder.contact,
          pageUrl: publicPageUrl(builder.path),
        },
        projects: page.projects.map((project) => ({
          ...cardOf(project),
          pageUrl: publicPageUrl(project.path),
          sources: project.sources,
          facts: project.facts,
          lines: project.lines,
        })),
      },
      { headers: { "Cache-Control": PUBLIC_CACHE } },
    );
  };
}

/** GET /api/builders/public: public builders, newest sourced change first. */
export function createDirectoryHandler(deps: BuildersApiDeps) {
  return async function GET(request: Request) {
    const rejected = rateLimitResponse(await deps.limit(request));
    if (rejected) {
      return rejected;
    }
    const url = new URL(request.url);
    const limit = Number.parseInt(url.searchParams.get("limit") ?? "24", 10);
    const cursor = url.searchParams.get("cursor") ?? undefined;
    try {
      const { builders, nextCursor } = await deps.listBuilders({
        limit: Number.isFinite(limit) ? Math.min(Math.max(limit, 1), 100) : 24,
        ...(cursor ? { cursor } : undefined),
      });
      return jsonResponse(
        {
          builders: builders.map((builder) => ({
            ...builder,
            pageUrl: publicPageUrl(builder.path),
          })),
          nextCursor,
        },
        { headers: { "Cache-Control": PUBLIC_CACHE } },
      );
    } catch (error) {
      logger.error("Error reading public builders:", error);
      return jsonResponse(
        { error: "Public builder directory is temporarily unavailable" },
        {
          status: 503,
          headers: {
            "Cache-Control": CACHE_CONTROL.privateNoStore,
            "Retry-After": "30",
          },
        },
      );
    }
  };
}
