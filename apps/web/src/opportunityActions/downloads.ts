import { createStarterArtifact } from "./artifacts";
import { getOpportunity } from "./catalog";
import { verifyOpportunity } from "./verification";

import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";

interface DownloadPorts {
  readonly limit: (
    request: Request,
  ) => Promise<{ allowed: boolean; response?: Response }>;
  readonly get: typeof getOpportunity;
  readonly verify: typeof verifyOpportunity;
  readonly create: typeof createStarterArtifact;
}
/** Public downloads never use owner context, save a Project, or send an application. */
export function createPublicStarterHandler(
  overrides: Partial<DownloadPorts> = {},
) {
  const ports: DownloadPorts = {
    limit: enforceApiRateLimit,
    get: getOpportunity,
    verify: verifyOpportunity,
    create: createStarterArtifact,
    ...overrides,
  };
  return async (
    request: Request,
    context: { params: Promise<{ id: string }> },
  ) => {
    const limit = await ports.limit(request);
    if (!limit.allowed) {
      return (
        limit.response ??
        Response.json(
          { error: "Too many downloads. Try again shortly." },
          { status: 429 },
        )
      );
    }
    const opportunity = ports.get((await context.params).id);
    if (!opportunity) {
      return Response.json(
        { error: "This opportunity is unavailable." },
        { status: 404 },
      );
    }
    try {
      const verification = await ports.verify(opportunity);
      if (verification.status !== "verified") {
        return Response.json(
          {
            error:
              "The source could not be verified just now. Try again later; no project was created.",
          },
          { status: 409, headers: { "Cache-Control": "no-store" } },
        );
      }
      const artifact = await ports.create(opportunity);
      return new Response(artifact.content, {
        headers: {
          "Content-Type": artifact.mimeType,
          "Content-Disposition": `attachment; filename="${artifact.filename.replace(/[^a-zA-Z0-9_.-]/g, "-")}"`,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "default-src 'none'; sandbox",
        },
      });
    } catch {
      return Response.json(
        {
          error:
            "Unable to prepare this starter. Please try again; no project was created.",
        },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
  };
}
