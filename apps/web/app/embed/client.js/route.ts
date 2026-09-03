import { EMBED_CLIENT_SCRIPT } from "@/embeds/clientScript";

export const revalidate = 3600;
export const runtime = "nodejs";

/** Dependency-free Web Component loader; it carries no credentials. */
export function GET(): Response {
  return new Response(EMBED_CLIENT_SCRIPT, {
    headers: {
      "Cache-Control": "public, max-age=3600, immutable",
      "Content-Type": "application/javascript; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
