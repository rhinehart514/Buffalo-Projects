import { hasUnparsedDeadline, isPostingActiveAtRead } from "../activeEvidence";
import { isWnyLocationText } from "../geography";
import type { RawJobPosting, RawLocation } from "../types";

import {
  buildSource,
  canonicalUrl,
  CollectorError,
  collectorFailure,
  collectorResult,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "./http";
import { extractJsonLdJobPostingsWithEvidence } from "./jsonld";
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

/** A location a source gave as one line of text rather than parts. */
function isLocationText(location: string | RawLocation): location is string {
  return typeof location === "string";
}

export interface CrelateCollectorConfig extends CollectorSourceOptions {
  tenant: string;
}

interface CrelateFetchOptions extends CollectorFetchOptions {
  now?: Date;
}

/** Public, whole-tenant RSS; geography is applied only after inventory validation. */
export async function collectCrelateJobsResult(
  config: CrelateCollectorConfig,
  options: CrelateFetchOptions = {},
): Promise<CollectorResult> {
  const jobs: RawJobPosting[] = [];
  const failures: CollectorFailure[] = [];
  const detailFailures: CollectorFailure[] = [];
  let expiredCount = 0;
  let detailVerifiedCount = 0;
  let detailAttempts = 0;
  const notes: string[] = [];
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let sourceTotal: number | null = null;
  let outOfScopeCount = 0;
  let duplicateCount = 0;
  const board = `https://jobs.crelate.com/portal/${encodeURIComponent(config.tenant)}`;
  const feed = `${board}/rss`;
  const source = {
    ...buildSource(config, `crelate:${config.tenant}`, board, "Crelate RSS"),
    sourceType: "staffing-agency",
    sourceTier: "staffing-agency" as const,
  };
  try {
    if (!config.tenant.trim() || !source.organization) {
      throw new CollectorError(
        "Crelate requires a tenant and the actual agency name",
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
        "Crelate RSS requires exactly one channel",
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
        "Crelate feed advertises an uncollected next page",
        "truncated",
      );
    }
    const items = xmlChildren(channel, "item");
    sourceTotal = items.length;
    const seen = new Set<string>();
    for (const item of items) {
      const title = singleLine(xmlChildText(item, "title"));
      const guid = xmlChildText(item, "guid");
      const url =
        canonicalUrl(xmlChildText(item, "link")) ?? canonicalUrl(guid);
      const id = guid ?? url;
      const location = singleLine(xmlChildText(item, "location"));
      if (!title || !url || !id || !location) {
        failures.push(
          collectorFailure(
            new CollectorError(
              "Crelate item missing title, URL, identity or location",
              "invalid_response",
            ),
            "listing",
            url,
            id,
          ),
        );
        continue;
      }
      if (seen.has(id)) {
        duplicateCount += 1;
        continue;
      }
      seen.add(id);
      if (!isWnyLocationText(location)) {
        outOfScopeCount += 1;
        continue;
      }
      if (detailAttempts >= 1_000) {
        failures.push(
          collectorFailure(
            new CollectorError(
              "Crelate detail verification limit reached",
              "truncated",
            ),
            "listing",
            feed,
          ),
        );
        break;
      }
      detailAttempts += 1;
      let detailPostedAt: string | null = null;
      let detailDeadline = singleLine(xmlChildText(item, "expirationDate"));
      let detailCity: string | null = null;
      let detailWorkMode: RawJobPosting["workMode"];
      try {
        if (!url.toLowerCase().startsWith(`${board.toLowerCase()}/job/`)) {
          throw new CollectorError(
            "Crelate detail URL is outside its tenant",
            "unapproved_host",
          );
        }
        const detail = await fetchTextWithStatus(url, {
          ...options,
          ...hostPolicyForUrl(board),
        });
        pagesFetched += 1;
        const extracted = extractJsonLdJobPostingsWithEvidence(
          detail.text,
          url,
        );
        const matches = extracted.jobs.filter(
          (job) => canonicalUrl(job.url) === url,
        );
        if (extracted.truncated || matches.length !== 1) {
          throw new CollectorError(
            "Crelate detail must identify exactly one matching JobPosting",
            "invalid_response",
          );
        }
        const posting = matches[0]!;
        const detailLocation = posting.location ?? null;
        const detailPlace = !detailLocation
          ? null
          : isLocationText(detailLocation)
            ? detailLocation
            : [
                detailLocation.city,
                detailLocation.region,
                detailLocation.country,
                detailLocation.raw,
              ]
                .filter(Boolean)
                .join(", ");
        if (detailPlace && !isWnyLocationText(detailPlace)) {
          throw new CollectorError(
            "Crelate detail geography conflicts with the regional feed",
            "invalid_response",
          );
        }
        detailCity = !detailLocation
          ? null
          : isLocationText(detailLocation)
            ? (detailLocation.split(",")[0]?.trim() ?? null)
            : (detailLocation.city ?? null);
        detailWorkMode = posting.workMode;
        detailPostedAt = feedTimestamp(posting.postedAt ?? null);
        const rawDeadline =
          singleLine(posting.deadline ?? null) ?? detailDeadline;
        detailDeadline =
          rawDeadline && /^\d{4}-\d{2}-\d{2}$/.test(rawDeadline)
            ? rawDeadline
            : (feedTimestamp(rawDeadline) ?? rawDeadline);
        if (hasUnparsedDeadline(detailDeadline)) {
          throw new CollectorError(
            "Crelate detail has an invalid validThrough date",
            "invalid_response",
          );
        }
        detailVerifiedCount += 1;
        if (
          !isPostingActiveAtRead(
            { freshness: "current", deadline: detailDeadline },
            options.now ?? new Date(),
          )
        ) {
          expiredCount += 1;
          notes.push(
            `${id}: withheld; detail validThrough ${detailDeadline} is past, despite RSS membership`,
          );
          continue;
        }
      } catch (error) {
        detailFailures.push(collectorFailure(error, "detail", url, id));
        continue;
      }
      const description = xmlChildText(item, "description");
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
      if (detailCity && detailCity.toLowerCase() !== city) {
        conflicts.push(detailCity);
      }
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
        postedAt:
          detailPostedAt ?? feedTimestamp(xmlChildText(item, "pubDate")),
        deadline: detailDeadline,
        workMode: detailWorkMode,
        // Dedicated source fields only. Description pay remains source text for the facts pipeline.
        pay: xmlChildText(item, "salary") ?? xmlChildText(item, "compensation"),
      });
    }
  } catch (error) {
    failures.push(collectorFailure(error, "listing", feed));
  }
  const result = collectorResult(
    jobs,
    pagesFetched,
    httpStatus,
    detailFailures,
    failures,
    failures.some((failure) => failure.code === "truncated"),
  );
  result.evidence = {
    sourceTotal,
    outOfScopeCount,
    canonicalDetailVerifiedCount: detailVerifiedCount,
    staleRejectedCount: expiredCount,
    freshnessUnknownCount: jobs.filter((job) => !job.postedAt).length,
    notes: [...notes, `Duplicate source identities: ${duplicateCount}`],
  };
  return result;
}
