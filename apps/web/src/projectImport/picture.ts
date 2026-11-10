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
 * Read a public https address, following at most a few redirects and checking
 * each hop again, so it can't be walked to an internal address. Nothing is
 * returned for an address that isn't public, or that never answers.
 */
export async function publicFetch(
  address: string | null | undefined,
  fetcher: typeof fetch = fetch,
): Promise<Response | null> {
  let url = address ? publicUrl(address) : null;
  for (let hop = 0; url && hop <= MAX_HOPS; hop += 1) {
    const upstream = await fetcher(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(6_000),
    }).catch(() => null);
    if (!upstream) {
      return null;
    }
    const next = upstream.headers.get("Location");
    if (upstream.status >= 300 && upstream.status < 400 && next) {
      url = publicUrl(next, url.href);
      continue;
    }
    return upstream;
  }
  return null;
}

/**
 * A project's own picture, served from our origin so the page's CSP stays as
 * it is. The address comes from the project's own page at import. Each hop of
 * a redirect is checked again, so it can't be walked to an internal address.
 */
/** The picture to show for a project: the owner's own, else its page's. */
export function pictureOf(
  project: { pictureUrl?: string | null | undefined },
  choice: { picture?: string | undefined } | undefined,
): string | null {
  return choice?.picture ?? project.pictureUrl ?? null;
}

export async function pictureResponse(
  pictureUrl: string | null | undefined,
  fetcher: typeof fetch = fetch,
): Promise<Response> {
  const upstream = await publicFetch(pictureUrl, fetcher);
  const type = upstream?.headers.get("Content-Type") ?? "";
  if (!upstream?.ok || !/^image\/(png|jpeg|webp|gif|avif)/i.test(type)) {
    return httpResponse(null, { status: 404 });
  }
  const bytes = await upstream.arrayBuffer();
  if (bytes.byteLength > MAX_BYTES) {
    return httpResponse(null, { status: 404 });
  }
  return httpResponse(bytes, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "private, max-age=3600, stale-while-revalidate=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
