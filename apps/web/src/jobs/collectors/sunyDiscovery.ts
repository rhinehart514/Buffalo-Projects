import { JSDOM } from "jsdom";

import { canonicalUrl } from "./http";

import {
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";

export const SUNY_DISCOVERY_URL =
  "https://www.suny.edu/careers/employment/index.cfm?s=y";

/** Directory evidence only: this is deliberately not a RawJobPosting. */
export interface SunyDiscoveryCandidate {
  applicationUrl: string;
  title: string;
  campus: string;
  region: string;
  endDateText: string;
  deadline: string | null;
  kind: "posting-link" | "campus-directory";
  poolOrVolunteer: boolean;
}

export interface SunyDiscoveryResult {
  candidates: SunyDiscoveryCandidate[];
  declaredRows: number | null;
  parsedRows: number;
  completeDirectory: boolean;
  issues: string[];
}

function text(element: Element | null): string {
  return (element?.textContent ?? "").replace(/\s+/gu, " ").trim();
}

/** Preserve source HTTP links as discovery evidence, never request them. */
function listingUrl(value: string | null): string | null {
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return null;
    }
    const publicCheck = new URL(url);
    publicCheck.protocol = "https:";
    return canonicalUrl(publicCheck.href) ? url.href : null;
  } catch {
    return null;
  }
}

function endDate(value: string): string | null {
  const match = /^End Date: (\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/u.exec(value);
  if (!match) {
    return null;
  }
  const year = Number(match[3]?.length === 2 ? `20${match[3]}` : match[3]);
  const month = Number(match[1]);
  const day = Number(match[2]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

/** Scope is explicit directory metadata; it is never an inferred worksite. */
export function parseSunyDiscovery(
  html: string,
  inScope: (candidate: SunyDiscoveryCandidate) => boolean,
): SunyDiscoveryResult {
  const dom = new JSDOM(html);
  try {
    const document = dom.window.document;
    const declared = /# of Positions Available:\s*(\d+)/u.exec(
      document.body.textContent ?? "",
    );
    const declaredRows = declared?.[1] ? Number(declared[1]) : null;
    const listings = [...document.querySelectorAll(".jobListing")];
    const issues: string[] = [];
    if (declaredRows === null) {
      issues.push("Missing declared inventory count");
    }
    if (declaredRows !== listings.length) {
      issues.push("Inventory row count mismatch");
    }
    const candidates = new Map<string, SunyDiscoveryCandidate>();
    for (const listing of listings) {
      const title = text(listing.querySelector(".jobTitle"));
      const campus = text(listing.querySelector(".campusLogo"));
      const region = text(listing.querySelector(".jobCatagory")).replace(
        /^Region:\s*/u,
        "",
      );
      const endDateText = text(listing.querySelector(".jobEndDate"));
      const applicationUrl = listingUrl(
        listing.closest("a")?.getAttribute("href") ?? null,
      );
      const deadline = endDate(endDateText);
      if (
        !title ||
        !campus ||
        !region ||
        !applicationUrl ||
        (endDateText !== "Open until filled" && deadline === null)
      ) {
        issues.push("Malformed directory row");
        continue;
      }
      const candidate: SunyDiscoveryCandidate = {
        applicationUrl,
        title,
        campus,
        region,
        endDateText,
        deadline,
        kind: /positions available on campus web site/iu.test(title)
          ? "campus-directory"
          : "posting-link",
        poolOrVolunteer:
          /\b(?:pool|adjunct|continuous|volunteer|open rank)\b/iu.test(title),
      };
      if (!inScope(candidate)) {
        continue;
      }
      const key = `${applicationUrl}\u0000${campus}`;
      const existing = candidates.get(key);
      if (existing && JSON.stringify(existing) !== JSON.stringify(candidate)) {
        issues.push(`Conflicting rows for ${applicationUrl}`);
      } else {
        candidates.set(key, candidate);
      }
    }
    return {
      candidates: [...candidates.values()],
      declaredRows,
      parsedRows: listings.length,
      completeDirectory: issues.length === 0,
      issues,
    };
  } finally {
    dom.window.close();
  }
}

/** Fixed public discovery surface; never fetches the linked ATS pages. */
export async function collectSunyDiscovery(
  inScope: (candidate: SunyDiscoveryCandidate) => boolean,
  options: CollectorFetchOptions = {},
): Promise<SunyDiscoveryResult> {
  const response = await fetchTextWithStatus(SUNY_DISCOVERY_URL, {
    ...options,
    ...hostPolicyForUrl(SUNY_DISCOVERY_URL),
    redirect: "manual",
    retries: 0,
    maxResponseBytes: options.maxResponseBytes ?? 8_000_000,
  });
  return parseSunyDiscovery(response.text, inScope);
}
