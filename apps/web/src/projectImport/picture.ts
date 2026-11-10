import "server-only";

import { httpResponse } from "@/lib/http/response";

const HOSTNAME =
  /^(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/i;
const MAX_BYTES = 4 * 1024 * 1024;
const MAX_HOPS = 2;

/** An https address on a public hostname: never an IP, never an internal name. */
function publicUrl(value: string, base?: string): URL | null {
  try {
    const url = new URL(value, base);
    const host = url.hostname;
    return url.protocol === "https:" &&
      !url.username &&
      !url.port &&
      HOSTNAME.test(host) &&
      !/^[\d.]+$/.test(host) &&
      !/(^localhost$|\.local$|\.internal$)/i.test(host)
      ? url
      : null;
  } catch {
    return null;
  }
}

/**
 * A project's own picture, served from our origin so the page's CSP stays as
 * it is. The address comes from the project's own page at import. Each hop of
 * a redirect is checked again, so it can't be walked to an internal address.
 */
export async function pictureResponse(
  pictureUrl: string | null | undefined,
  fetcher: typeof fetch = fetch,
): Promise<Response> {
  let url = pictureUrl ? publicUrl(pictureUrl) : null;
  for (let hop = 0; url && hop <= MAX_HOPS; hop += 1) {
    const upstream = await fetcher(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(6_000),
    }).catch(() => null);
    if (!upstream) {
      break;
    }
    const next = upstream.headers.get("Location");
    if (upstream.status >= 300 && upstream.status < 400 && next) {
      url = publicUrl(next, url.href);
      continue;
    }
    const type = upstream.headers.get("Content-Type") ?? "";
    if (!upstream.ok || !/^image\/(png|jpeg|webp|gif|avif)/i.test(type)) {
      break;
    }
    const bytes = await upstream.arrayBuffer();
    if (bytes.byteLength > MAX_BYTES) {
      break;
    }
    return httpResponse(bytes, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "private, max-age=3600, stale-while-revalidate=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  return httpResponse(null, { status: 404 });
}
