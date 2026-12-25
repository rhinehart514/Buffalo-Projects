import "server-only";

import { fetchPinnedHttp } from "@/lib/http/pinnedHttpFetch";
import { isPublicSiteName } from "@/lib/http/publicAddress";
import {
  type AddressLookup,
  isSafeRemoteUrl,
  resolvePublicAddresses,
} from "@/lib/http/publicFetch";

const MAX_HOPS = 2;

/** An https address on a public hostname: never an IP, never an internal name. */
function publicUrl(value: string, base?: string): URL | null {
  try {
    const url = new URL(value, base);
    return url.protocol === "https:" &&
      !url.username &&
      !url.port &&
      isPublicSiteName(url.hostname)
      ? url
      : null;
  } catch {
    return null;
  }
}

/**
 * Read a public https address, following at most a few redirects and checking
 * each hop again, so it can't be walked to an internal address. On the real
 * network every hop must also resolve only to public addresses (the same check
 * as `fetchPublic`), and the connection is pinned to the address that was
 * checked, so DNS can't rebind in between. A test that hands in its own
 * fetcher is the whole network; it passes `lookupAddresses` to exercise the
 * resolved-address check. Nothing is returned for an address that isn't
 * public, or that never answers.
 */
export async function publicFetch(
  address: string | null | undefined,
  fetcher: typeof fetch = fetch,
  lookupAddresses?: AddressLookup,
): Promise<Response | null> {
  const realNetwork = fetcher === globalThis.fetch;
  let url = address ? publicUrl(address) : null;
  for (let hop = 0; url && hop <= MAX_HOPS; hop += 1) {
    if (!isSafeRemoteUrl(url)) {
      return null;
    }
    const resolved =
      realNetwork || lookupAddresses
        ? (await resolvePublicAddresses(url, lookupAddresses))?.[0]
        : undefined;
    if ((realNetwork || lookupAddresses) && !resolved) {
      return null;
    }
    const signal = AbortSignal.timeout(6_000);
    const upstream = await (
      realNetwork && resolved
        ? fetchPinnedHttp(url.href, {
            redirect: "manual",
            signal,
            resolvedAddress: resolved,
          })
        : fetcher(url, { redirect: "manual", signal })
    ).catch(() => null);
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
