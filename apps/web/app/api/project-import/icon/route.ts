import { httpResponse } from "@/lib/http/response";
export const runtime = "nodejs";

const HOSTNAME =
  /^(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/i;

/**
 * No icon is an answer, not an error: 204 keeps it out of the console, and the
 * short cache keeps a page from asking again for every row.
 */
function noIcon(): Response {
  return httpResponse(null, {
    status: 204,
    headers: { "Cache-Control": "public, max-age=3600" },
  });
}

/**
 * GET /api/project-import/icon?host=example.com
 * A project's favicon, served from our own origin so the page's CSP stays as
 * it is. Only ever asks Google's favicon service, and only for a public
 * hostname, so it can't be pointed at an internal address. 204 when the site
 * has no icon.
 */
export async function GET(request: Request) {
  const host = new URL(request.url).searchParams.get("host") ?? "";
  if (
    !HOSTNAME.test(host) ||
    /^[\d.]+$/.test(host) ||
    /^(localhost|.*\.local|.*\.internal)$/i.test(host)
  ) {
    return httpResponse(null, { status: 400 });
  }
  const upstream = await fetch(
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`,
    {
      redirect: "follow",
      signal: AbortSignal.timeout(5_000),
    },
  ).catch(() => null);
  const type = upstream?.headers.get("Content-Type") ?? "";
  if (!upstream?.ok || !type.startsWith("image/")) {
    return noIcon();
  }
  const bytes = await upstream.arrayBuffer();
  if (bytes.byteLength > 64 * 1024) {
    return noIcon();
  }
  return httpResponse(bytes, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
