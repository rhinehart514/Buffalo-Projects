import { hasUnparsedDeadline, isPostingActiveAtRead } from "../activeEvidence";
import { isWnyLocationText } from "../geography";
import type { RawJobPosting } from "../types";

import {
  buildSource,
  canonicalUrl,
  CollectorError,
  collectorFailure,
  collectorResult,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "./http";
import type {
  CollectorFailure,
  CollectorFetchOptions,
  CollectorResult,
  CollectorSourceOptions,
} from "./types";
import {
  feedTimestamp,
  htmlText,
  parseXmlDocument,
  singleLine,
  xmlChildren,
  xmlChildText,
} from "./xml";

export interface HaleyCollectorConfig extends CollectorSourceOptions {
  feedUrl: string;
  listingInScope?: (location: string) => boolean;
}

export interface HaleyFetchOptions extends CollectorFetchOptions {
  now?: Date;
}

/** Tenant RSS; geography is applied only after inventory validation. */
export async function collectHaleyJobsResult(
  config: HaleyCollectorConfig,
  options: HaleyFetchOptions = {},
): Promise<CollectorResult> {
  const jobs: RawJobPosting[] = [];
  const failures: CollectorFailure[] = [];
  const notes: string[] = [];
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let sourceTotal: number | null = null;
  let outOfScopeCount = 0;
  let duplicateCount = 0;
  const feed = config.feedUrl;
  const board = canonicalUrl(feed) ? new URL("/", feed).href : feed;
  const source = {
    ...buildSource(
      config,
      `haley:${canonicalUrl(feed) ? new URL(feed).hostname : "invalid"}`,
      board,
      "Haley RSS",
    ),
    sourceType: "staffing-agency",
    sourceTier: "staffing-agency" as const,
  };
  try {
    if (
      new URL(feed).protocol !== "https:" ||
      new URL(feed).pathname !== "/rss/rss.smpl" ||
      !source.organization
    ) {
      throw new CollectorError(
        "Haley requires an HTTPS RSS feed URL and the actual agency name",
        "invalid_response",
      );
    }
    const response = await fetchTextWithStatus(feed, {
      ...options,
      ...hostPolicyForUrl(feed),
    });
    pagesFetched = 1;
    httpStatus = response.status;
    const document = parseXmlDocument(response.text);
    const root = document.documentElement;
    const channels = xmlChildren(root, "channel");
    if (root.localName !== "rss" || channels.length !== 1) {
      throw new CollectorError(
        "Haley RSS requires exactly one channel",
        "invalid_response",
      );
    }
    const channel = channels[0]!;
    // A next link means this is not the documented whole-board inventory.
    if (
      xmlChildren(channel, "link").some(
        (link) => link.getAttribute("rel") === "next",
      )
    ) {
      throw new CollectorError(
        "Haley feed advertises an uncollected next page",
        "truncated",
      );
    }
    const items = xmlChildren(channel, "item");
    sourceTotal = items.length;
    if (items.length >= 1000) {
      throw new CollectorError(
        "Haley RSS may be capped at large inventories; use publisher XML for 1000+ rows",
        "truncated",
      );
    }
    const seen = new Map<string, string>();
    for (const item of items) {
      const title = singleLine(xmlChildText(item, "title"));
      const guid = xmlChildText(item, "guid");
      const url =
        canonicalUrl(xmlChildText(item, "link")) ?? canonicalUrl(guid);
      const id = xmlChildText(item, "referencenumber") ?? guid ?? url;
      const cityField = singleLine(xmlChildText(item, "city"));
      const state = singleLine(xmlChildText(item, "state"));
      const location = cityField && state ? `${cityField}, ${state}` : null;
      if (
        !title ||
        !url ||
        !id ||
        new URL(url).protocol !== "https:" ||
        new URL(url).hostname !== new URL(feed).hostname
      ) {
        failures.push(
          collectorFailure(
            new CollectorError(
              "Haley item missing title, URL, identity or location",
              "invalid_response",
            ),
            "listing",
            url,
            id,
          ),
        );
        continue;
      }
      const signature = item.outerHTML;
      if (seen.has(id)) {
        if (seen.get(id) !== signature) {
          failures.push(
            collectorFailure(
              new CollectorError(
                "Conflicting duplicate Haley reference",
                "invalid_response",
              ),
              "listing",
              url,
              id,
            ),
          );
        }
        duplicateCount += 1;
        continue;
      }
      seen.set(id, signature);
      if (
        !location ||
        !(config.listingInScope
          ? config.listingInScope(location)
          : /^(?:NY|New York)$/i.test(state ?? "") &&
            isWnyLocationText(location))
      ) {
        outOfScopeCount += 1;
        continue;
      }
      if (
        /\b(?:talent (?:network|pool)|general application|future opportunities)\b/i.test(
          title,
        )
      ) {
        notes.push(`${id}: general recruiting/talent pool held`);
        outOfScopeCount += 1;
        continue;
      }
      const rawDeadline = singleLine(xmlChildText(item, "expirationDate"));
      const deadline =
        rawDeadline && /^\d{4}-\d{2}-\d{2}$/.test(rawDeadline)
          ? rawDeadline
          : (feedTimestamp(rawDeadline) ?? rawDeadline);
      if (hasUnparsedDeadline(deadline)) {
        failures.push(
          collectorFailure(
            new CollectorError(
              "Haley item has an invalid expiration date",
              "invalid_response",
            ),
            "listing",
            url,
            id,
          ),
        );
        continue;
      }
      if (
        !isPostingActiveAtRead(
          { freshness: "current", deadline },
          options.now ?? new Date(),
        )
      ) {
        notes.push(`${id}: explicitly expired posting held`);
        outOfScopeCount += 1;
        continue;
      }
      const description =
        [
          xmlChildText(item, "description"),
          xmlChildText(item, "requirements"),
          xmlChildText(item, "additionalinfo"),
        ]
          .filter(Boolean)
          .join("\n") || null;
      const text = description ? htmlText(description) : "";
      // Preserve conflicting source statements without choosing a precise town.
      const statedPlaces = [
        ...text.matchAll(
          /\b([A-Z][a-z]+(?: [A-Z][a-z]+)?),\s*(?:NY|New York)\b/gu,
        ),
      ].map((match) => match[0]);
      const city = location.split(",")[0]?.trim().toLowerCase();
      const conflicts = statedPlaces.filter(
        (place) =>
          isWnyLocationText(place) &&
          place.split(",")[0]?.toLowerCase() !== city,
      );
      if (conflicts.length) {
        notes.push(
          `${id}: feed location ${location}; description also states ${[...new Set(conflicts)].join("; ")}; precise locality withheld`,
        );
      }
      jobs.push({
        source,
        externalId: id,
        title,
        employer: source.organization,
        url,
        applicationUrl: url,
        description,
        location: conflicts.length
          ? {
              raw: location,
              display: "Western New York",
              region: "NY",
              country: "US",
              city: null,
            }
          : location,
        postedAt: feedTimestamp(xmlChildText(item, "pubDate")),
        deadline,
        // Dedicated source fields only. Description pay remains source text for the facts pipeline.
        pay: xmlChildText(item, "payrate"),
      });
    }
  } catch (error) {
    failures.push(collectorFailure(error, "listing", feed));
  }
  const result = collectorResult(
    jobs,
    pagesFetched,
    httpStatus,
    [],
    failures,
    failures.some((failure) => failure.code === "truncated"),
  );
  result.evidence = {
    sourceTotal,
    outOfScopeCount,
    freshnessUnknownCount: jobs.filter((job) => !job.postedAt).length,
    notes: [...notes, `Duplicate source identities: ${duplicateCount}`],
  };
  return result;
}
