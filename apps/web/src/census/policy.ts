import { z } from "zod";

import { analyticsContentGroup } from "@/services/analyticsPolicy";

/**
 * The census counts every human page view on the public site, with no cookie
 * and nothing that names a person: a page's section and, on a visit's first
 * page, the site that sent it. Google Analytics stays the consent-gated
 * sample for detail; this is the total it is checked against.
 */
export const CENSUS_ENDPOINT = "/api/census";

/**
 * What one page sends: its path `p`; `l` and the referrer `r` on the first
 * page of a visit (a page load not reached from our own site); `b` when the
 * browser looks automated.
 */
export const censusPingSchema = z.object({
  p: z.string().max(2048),
  l: z.literal(1).optional(),
  r: z.string().max(2048).optional(),
  b: z.literal(1).optional(),
});
export type CensusPing = z.infer<typeof censusPingSchema>;

export interface CensusView {
  section: string;
  /** The first page of a visit. */
  landing: boolean;
  /** Hostname of the site that sent the visit; null when none or our own. */
  referrer: string | null;
  bot: boolean;
}

/** Only a hostname: never a referring path, query or search text. */
export function referrerHost(referrer: string | undefined): string | null {
  if (!referrer) {
    return null;
  }
  try {
    const url = new URL(referrer);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return null;
    }
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (host === "buffaloprojects.com") {
      return null;
    }
    return /^[a-z0-9.-]{1,80}$/.test(host) ? host : null;
  } catch {
    return null;
  }
}

/** "(direct)" for a visit with no referring site; dots become a safe map key. */
export function referrerKey(host: string | null): string {
  return host ? host.replaceAll(".", "_") : "(direct)";
}

/** Any Google search host (google.com, google.co.uk), the slice Search Console also counts. */
export function isGoogleSearch(host: string | null): boolean {
  return host !== null && /^google\.[a-z.]+$/.test(host);
}

export function censusView(ping: CensusPing): CensusView {
  let pathname = "/";
  try {
    pathname = new URL(ping.p, "https://buffaloprojects.com").pathname;
  } catch {
    // An unreadable path still counts, as "other".
  }
  return {
    section: analyticsContentGroup(pathname),
    landing: ping.l === 1,
    referrer: ping.l === 1 ? referrerHost(ping.r) : null,
    bot: ping.b === 1,
  };
}
