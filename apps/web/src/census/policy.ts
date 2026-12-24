import { z } from "zod";

import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { analyticsContentGroup } from "@/services/analyticsPolicy";
import { DAY_MS } from "@/time/duration";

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
  w: z.enum(["new", "back", "again"]).optional(),
  c: z.string().max(100).optional(),
  l: z.literal(1).optional(),
  r: z.string().max(2048).optional(),
  b: z.literal(1).optional(),
});
export type CensusPing = z.infer<typeof censusPingSchema>;

/**
 * The one thing the browser remembers: the ISO week it was last counted in,
 * like "2026-W51". No identifier. On the first page of a new week it sends
 * how this week relates to that one, once:
 * - "new": no week remembered (first visit, or storage was cleared)
 * - "back": last counted the week before, the bet's "every week"
 * - "again": last counted in some earlier week
 */
export const CENSUS_WEEK_KEY = "buffalo-census-week";
export type WeekReturn = "new" | "back" | "again";

/** "2026-W51" for a YYYY-MM-DD day: ISO weeks start Monday; week 1 holds a Thursday. */
export function isoWeekOf(isoDay: string): string {
  const day = new Date(`${isoDay}T00:00:00Z`);
  const weekday = day.getUTCDay() || 7;
  day.setUTCDate(day.getUTCDate() + 4 - weekday);
  const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1);
  const week = Math.ceil((day.getTime() - yearStart) / DAY_MS / 7 + 1 / 7);
  return `${day.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/** The ISO week before the one holding `isoDay`, across year ends. */
export function weekBefore(isoDay: string): string {
  const day = new Date(`${isoDay}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - 7);
  return isoWeekOf(day.toISOString().slice(0, 10));
}

/** How today's week relates to the remembered one; null when already counted this week. */
export function weekReturn(
  remembered: string | null,
  today: string,
): WeekReturn | null {
  const thisWeek = isoWeekOf(today);
  if (remembered === thisWeek) {
    return null;
  }
  if (!remembered || !/^\d{4}-W\d{2}$/.test(remembered)) {
    return "new";
  }
  return remembered === weekBefore(today) ? "back" : "again";
}

export interface CensusView {
  section: string;
  /** The first page of a visit. */
  landing: boolean;
  /** Hostname of the site that sent the visit; null when none or our own. */
  referrer: string | null;
  bot: boolean;
  week: WeekReturn | null;
  /** The label on the link that started the visit (`via` or `utm_source`), as a map key. */
  campaign: string | null;
}

/**
 * The short label our own links carry: `via` (share, mcp, embed, a listing)
 * or `utm_source` (alerts, linkedin). Only a short slug is kept; anything
 * longer or stranger is dropped, so no free text or address gets through.
 */
export function campaignLabel(search: string): string | null {
  const params = new URLSearchParams(search);
  const label = (params.get("via") ?? params.get("utm_source") ?? "")
    .trim()
    .toLowerCase();
  return /^[a-z0-9][a-z0-9._-]{0,39}$/.test(label) && !label.includes("@")
    ? label
    : null;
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
    pathname = new URL(ping.p, PUBLIC_SITE_URL).pathname;
  } catch {
    // An unreadable path still counts, as "other".
  }
  return {
    section: analyticsContentGroup(pathname),
    landing: ping.l === 1,
    referrer: ping.l === 1 ? referrerHost(ping.r) : null,
    bot: ping.b === 1,
    week: ping.w ?? null,
    campaign:
      ping.l === 1 && ping.c
        ? (campaignLabel(`?via=${encodeURIComponent(ping.c)}`)?.replaceAll(
            ".",
            "_",
          ) ?? null)
        : null,
  };
}
