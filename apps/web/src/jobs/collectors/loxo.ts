import { JSDOM } from "jsdom";
import { z } from "zod";

import type { RawJobPosting } from "../types";

import { type CollectorConfig, defineCollector } from "./adapter";
import { collectorFailure, collectorResult } from "./http";
import { extractJsonLdJobPostingsWithEvidence } from "./jsonld";
import type { CollectorResult } from "./types";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";

const loxoConfig = {
  boardUrl: z.string(),
};

export type LoxoCollectorConfig = CollectorConfig<typeof loxoConfig>;

export const loxoCollector = defineCollector({
  name: "loxo-board",
  config: loxoConfig,
  collect: collectLoxoJobsResult,
});

/** Loxo's employer board lists each opening twice (title and card overlay).
 * Read only title links and verify the employer on the shared agency host. */
export async function collectLoxoJobsResult(
  config: LoxoCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const { boardUrl } = config;
  const request = { ...options, ...hostPolicyForUrl(boardUrl) };
  const jobs: RawJobPosting[] = [];
  const details: CollectorFailure[] = [];
  let pages = 0;
  let status: number | null = null;
  try {
    const response = await fetchTextWithStatus(boardUrl, request);
    pages++;
    status = response.status;
    const document = JSDOM.fragment(response.text);
    const cards = document.querySelectorAll(".jobs-listing-card");
    const urls = new Set<string>();
    for (const card of cards) {
      const path = card.querySelector("a.job-title")?.getAttribute("href");
      if (path && /^\/job\/[a-zA-Z0-9_-]+=*$/u.test(path)) {
        urls.add(new URL(path, boardUrl).href);
      }
    }
    if (
      !urls.size ||
      urls.size !== cards.length ||
      document.querySelector('[rel="next"], .pagination')
    ) {
      throw new CollectorError(
        "Incomplete Loxo job listing",
        "invalid_response",
      );
    }
    for (const url of urls) {
      try {
        const detail = await fetchTextWithStatus(url, request);
        pages++;
        const parsed = extractJsonLdJobPostingsWithEvidence(
          detail.text,
          url,
          config,
        );
        const [job] = parsed.jobs;
        if (
          parsed.truncated ||
          parsed.jobs.length !== 1 ||
          !job?.employer ||
          !job.url ||
          new URL(job.url).pathname !== new URL(url).pathname
        ) {
          throw new CollectorError(
            "Expected one matching Loxo posting",
            "invalid_response",
          );
        }
        jobs.push({ ...job, url, applicationUrl: url });
      } catch (error) {
        details.push(collectorFailure(error, "detail", url));
      }
    }
    return {
      ...collectorResult(jobs, pages, status, details, []),
      evidence: { sourceTotal: urls.size },
    };
  } catch (error) {
    return collectorResult(
      [],
      pages,
      status,
      [],
      [collectorFailure(error, "listing", boardUrl)],
    );
  }
}
