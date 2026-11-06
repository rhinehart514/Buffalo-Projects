import { z } from "zod";

import type { RawJobPosting } from "../types";
import { findWnyMunicipality } from "../wnyMunicipalities";

import {
  boundedInteger,
  buildSource,
  collectorFailure,
  collectorResult,
} from "./http";
import { type CollectorResult, type CollectorSourceOptions } from "./types";
import { WorkableXmlStream } from "./workableXmlStream";
import { feedTimestamp } from "./xml";

import { CollectorError } from "@/lib/http/collectionTransport";
import {
  DEFAULT_USER_AGENT,
  type CollectorFetchOptions,
} from "@/lib/http/collectionTypes";
import { normalizeSafeUrl } from "@/lib/http/collectionUrl";
import { HostThrottle } from "@/lib/http/hostThrottle";
import { defaultRobotsGuard } from "@/lib/http/robots";

export const WORKABLE_FEED_URL = "https://www.workable.com/boards/workable.xml";
export interface WorkableCollectorConfig extends CollectorSourceOptions {
  maxJobs?: number;
  maxFragmentChars?: number;
}
export interface WorkableMetrics {
  decodedBytes: number;
  rows: number;
  regionalRows: number;
  heldRows: number;
  duplicateRows: number;
  rejectedRows: number;
  validXmlEnd: boolean;
  elapsedMs: number;
  /** Source-stated WNY relationships, keyed by reference number. */
  locations: Record<string, string[]>;
}
export type WorkableCollectorResult = CollectorResult & {
  metrics: WorkableMetrics;
};
const throttle = new HostThrottle();
const streamSchema = z.instanceof(ReadableStream<Uint8Array>);

/** One request, no buffered fallback and no redirects. Injected fetchers must
 * expose a byte ReadableStream body; text() is deliberately never invoked. */
export async function collectWorkableJobsResult(
  config: WorkableCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<WorkableCollectorResult> {
  const started = Date.now();
  const metrics: WorkableMetrics = {
    decodedBytes: 0,
    rows: 0,
    regionalRows: 0,
    heldRows: 0,
    duplicateRows: 0,
    rejectedRows: 0,
    validXmlEnd: false,
    elapsedMs: 0,
    locations: {},
  };
  const jobs = new Map<string, RawJobPosting>();
  const failures = [];
  let status: number | null = null;
  const controller = new AbortController();
  const timeoutMs = boundedInteger(options.timeoutMs, 120_000, 120_000);
  const maxBytes = boundedInteger(
    options.maxResponseBytes,
    1_500_000_000,
    2_000_000_000,
  );
  const timer = setTimeout(
    () => controller.abort(new CollectorError("Workable timeout", "timeout")),
    timeoutMs,
  );
  const abort = () =>
    controller.abort(new CollectorError("Workable aborted", "aborted"));
  options.signal?.addEventListener("abort", abort, { once: true });
  if (options.signal?.aborted) {
    abort();
  }
  const fetcher = options.fetcher ?? fetch;
  const limiter = options.throttle ?? throttle;
  const ua = options.userAgent ?? DEFAULT_USER_AGENT;
  const source = buildSource(
    {
      ...config,
      organization: "Workable global job board",
      source: { ...config.source, organization: "Workable global job board" },
    },
    "workable-global",
    WORKABLE_FEED_URL,
    "workable",
  );
  const parser = new WorkableXmlStream(
    (row) => {
      metrics.rows++;
      const city = row["city"] ?? "";
      if (
        !findWnyMunicipality(city) ||
        !/^(ny|new york)$/i.test(row["state"] ?? "") ||
        !/^(us|usa|united states)$/i.test(row["country"] ?? "") ||
        /^true$/i.test(row["remote"] ?? "")
      ) {
        return;
      }
      metrics.regionalRows++;
      if (
        /^(aurora|cold\s*spring)$/i.test(city) ||
        /inns of aurora/i.test(row["company"] ?? "") ||
        (Boolean(row["postalcode"]) &&
          /^68801(?:-\d{4})?$/.test(row["postalcode"] ?? ""))
      ) {
        metrics.heldRows++;
        return;
      }
      const id = row["referencenumber"];
      const url = row["url"];
      if (
        !id ||
        !row["title"] ||
        !row["company"] ||
        !url ||
        !normalizeSafeUrl(url, {
          allowedHosts: ["apply.workable.com"],
          allowedHostRelation: "exact",
        }) ||
        new URL(url).protocol !== "https:"
      ) {
        metrics.rejectedRows++;
        return;
      }
      const location = [city, row["state"], row["country"], row["postalcode"]]
        .filter(Boolean)
        .join(", ");
      if (jobs.has(id)) {
        metrics.duplicateRows++;
        if (!metrics.locations[id]!.includes(location)) {
          metrics.locations[id]!.push(location);
        }
        return;
      }
      if (jobs.size >= boundedInteger(config.maxJobs, 10_000, 100_000)) {
        throw new CollectorError("Workable job cap reached", "truncated");
      }
      metrics.locations[id] = [location];
      jobs.set(id, {
        source,
        externalId: id,
        title: row["title"],
        employer: row["company"],
        organization: row["company"],
        url,
        applicationUrl: url,
        description: row["description"] || null,
        location,
        postedAt: feedTimestamp(row["date"] ?? null),
      });
    },
    boundedInteger(config.maxFragmentChars, 2_000_000, 2_000_000),
  );
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  const guarded = async <T>(operation: Promise<T>): Promise<T> => {
    controller.signal.throwIfAborted();
    let listener: (() => void) | undefined;
    try {
      return await Promise.race([
        operation,
        new Promise<never>((_, reject) => {
          listener = () =>
            reject(
              controller.signal.reason instanceof Error
                ? controller.signal.reason
                : new Error("Workable aborted"),
            );
          controller.signal.addEventListener("abort", listener, { once: true });
        }),
      ]);
    } finally {
      if (listener) {
        controller.signal.removeEventListener("abort", listener);
      }
    }
  };
  try {
    if (
      options.allowedHosts &&
      !options.allowedHosts.includes("www.workable.com")
    ) {
      throw new CollectorError("Workable host refused", "unapproved_host");
    }
    const verdict = await guarded(
      (options.robots ?? defaultRobotsGuard(options.fetcher)).check(
        WORKABLE_FEED_URL,
        ua,
        { schedule: (host, task) => limiter.run(host, task) },
      ),
    );
    if (!verdict.allowed) {
      throw new CollectorError(
        "Workable robots refused: " + verdict.reason,
        verdict.reason === "disallowed"
          ? "robots_disallowed"
          : "robots_unavailable",
      );
    }
    await guarded(
      limiter.run("www.workable.com", async () => {
        controller.signal.throwIfAborted();
        const response = await guarded(
          fetcher(WORKABLE_FEED_URL, {
            headers: {
              ...Object.fromEntries(new Headers(options.headers)),
              "User-Agent": ua,
            },
            redirect: "manual",
            signal: controller.signal,
          }),
        );
        status = response.status;
        const body = streamSchema.safeParse(response.body);
        if (!body.success) {
          throw new CollectorError(
            "Workable requires a streaming byte response",
            "invalid_response",
          );
        }
        reader = body.data.getReader();
        if (!response.ok) {
          throw new CollectorError(`Workable HTTP ${status}`, "http", status);
        }
        if (response.url && response.url !== WORKABLE_FEED_URL) {
          throw new CollectorError(
            "Workable unexpected redirect",
            "unapproved_host",
          );
        }
        const decoder = new TextDecoder("utf-8", { fatal: true });
        for (;;) {
          const chunk = await guarded(reader.read());
          if (chunk.done) {
            break;
          }
          metrics.decodedBytes += chunk.value.byteLength;
          if (metrics.decodedBytes > maxBytes) {
            throw new CollectorError(
              "Workable decoded byte cap exceeded",
              "response_too_large",
            );
          }
          parser.write(decoder.decode(chunk.value, { stream: true }));
        }
        parser.write(decoder.decode());
        parser.end();
        metrics.validXmlEnd = true;
      }),
    );
  } catch (error) {
    failures.push(collectorFailure(error, "listing", WORKABLE_FEED_URL));
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", abort);
    if (reader) {
      void reader.cancel().catch(() => undefined);
    }
    controller.abort();
    metrics.elapsedMs = Date.now() - started;
  }
  // Preserve all relevant source locations without creating additional identities.
  for (const [id, job] of jobs) {
    job.location = metrics.locations[id]!.join("; ");
  }
  const result = collectorResult(
    [...jobs.values()],
    status === null ? 0 : 1,
    status,
    [],
    failures,
    !metrics.validXmlEnd,
  );
  result.evidence = {
    sourceTotal: metrics.validXmlEnd ? metrics.rows : null,
    policyRejectedCount: metrics.rejectedRows,
    notes: [
      "Workable global board; location relationships retained in metrics. Unseen jobs may close only after valid full XML EOF.",
    ],
  };
  return { ...result, metrics };
}
