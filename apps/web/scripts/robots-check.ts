#!/usr/bin/env tsx
/**
 * Checks every active job and event source against its live robots.txt:
 *
 *   pnpm jobs:robots            table of allowed / blocked / unknown sources
 *   pnpm jobs:robots --json     the same, as JSON
 *
 * Read-only. First each collector runs with a guard that records the URLs it
 * would request and refuses them all, so nothing is fetched and the URLs are
 * exactly the ones the collector builds (its listing or feed request, plus
 * any fallback it tries when that fails). Then one robots.txt request per
 * origin, through the same matcher the refresh uses, decides each URL.
 *
 * Exits 1 when any source would be blocked or its robots.txt is unreadable.
 * Do not change a collector config to get around a block; list it for the
 * source owner (docs/runbooks/robots.md).
 */
import { collectConfiguredSource } from "../src/jobs/acquisition";
import { AUTOMATED_COLLECTOR_CONFIGS } from "../src/jobs/collectorConfigs";
import { collectConsiderJobsResult } from "../src/jobs/collectors/consider";
import {
  createRobotsGuard,
  robotsRefusalMessage,
  type RobotsGuard,
} from "../src/jobs/collectors/robots";
import {
  DEFAULT_USER_AGENT,
  type CollectorFetcher,
} from "../src/jobs/collectors/types";
import { FORTY_THREE_NORTH_SOURCE_ID } from "../src/jobs/sourceRegistry";
import { EVENT_FEEDS } from "../src/events/feeds";
import { readEventFeed } from "../src/events/sourceReader";

const EVENTS_USER_AGENT = "BuffaloProjectsEventsCollector/1.0";
/** Gap between robots.txt requests, so the check itself stays polite. */
const ROBOTS_GAP_MS = 500;

interface Planned {
  pipeline: "jobs" | "events";
  sourceId: string;
  adapter: string;
  userAgent: string;
  urls: { url: string; userAgent: string }[];
}

type Outcome = "allowed" | "blocked" | "unknown";

const noNetwork: CollectorFetcher = () =>
  Promise.reject(new Error("robots check plans requests without sending them"));

function recorder(planned: Planned): RobotsGuard {
  return {
    check: (url, userAgent) => {
      planned.urls.push({ url, userAgent });
      return Promise.resolve({
        allowed: false,
        reason: "unavailable",
        robotsUrl: `${new URL(url).origin}/robots.txt`,
        detail: "planning only",
      });
    },
  };
}

async function plan(): Promise<Planned[]> {
  const plans: Planned[] = [];
  for (const config of AUTOMATED_COLLECTOR_CONFIGS) {
    const planned: Planned = {
      pipeline: "jobs",
      sourceId: config.sourceId ?? config.canonicalSourceId,
      adapter: config.adapter,
      userAgent: DEFAULT_USER_AGENT,
      urls: [],
    };
    await collectConfiguredSource(config, {
      fetcher: noNetwork,
      robots: recorder(planned),
      retries: 0,
    }).catch(() => undefined);
    plans.push(planned);
  }

  const north: Planned = {
    pipeline: "jobs",
    sourceId: FORTY_THREE_NORTH_SOURCE_ID,
    adapter: "consider",
    userAgent: DEFAULT_USER_AGENT,
    urls: [],
  };
  await collectConsiderJobsResult(
    {
      source: {
        sourceId: FORTY_THREE_NORTH_SOURCE_ID,
        sourceUrl: "https://jobs.43north.org/jobs",
      },
      pageSize: 50,
      maxPages: 1,
      verifyCanonicalDetails: false,
    },
    { fetcher: noNetwork, robots: recorder(north), retries: 0 },
  ).catch(() => undefined);
  plans.push(north);

  const now = new Date();
  for (const feed of EVENT_FEEDS) {
    const planned: Planned = {
      pipeline: "events",
      sourceId: feed.id,
      adapter: feed.format,
      userAgent: EVENTS_USER_AGENT,
      urls: [],
    };
    await readEventFeed(feed, {
      now,
      fetcher: noNetwork,
      robots: recorder(planned),
      sleep: () => Promise.resolve(),
    }).catch(() => undefined);
    plans.push(planned);
  }
  return plans;
}

interface Checked {
  pipeline: Planned["pipeline"];
  sourceId: string;
  adapter: string;
  outcome: Outcome;
  urls: { url: string; outcome: Outcome; detail: string | null }[];
}

async function main(): Promise<void> {
  const plans = await plan();
  const guard = createRobotsGuard();
  const origins = new Set<string>();
  const checked: Checked[] = [];
  for (const planned of plans) {
    const urls: Checked["urls"] = [];
    const unique = new Map(planned.urls.map((entry) => [entry.url, entry]));
    for (const { url, userAgent } of unique.values()) {
      const origin = new URL(url).origin;
      if (!origins.has(origin)) {
        origins.add(origin);
        if (origins.size > 1) {
          await new Promise((resolve) => setTimeout(resolve, ROBOTS_GAP_MS));
        }
      }
      const verdict = await guard.check(url, userAgent);
      urls.push(
        verdict.allowed
          ? { url, outcome: "allowed", detail: null }
          : {
              url,
              outcome: verdict.reason === "disallowed" ? "blocked" : "unknown",
              detail: robotsRefusalMessage(url, userAgent, verdict),
            },
      );
    }
    const outcome: Outcome =
      urls.length === 0
        ? "unknown"
        : urls.some((entry) => entry.outcome === "blocked")
          ? "blocked"
          : urls.some((entry) => entry.outcome === "unknown")
            ? "unknown"
            : "allowed";
    checked.push({
      pipeline: planned.pipeline,
      sourceId: planned.sourceId,
      adapter: planned.adapter,
      outcome,
      urls,
    });
  }

  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({ origins: origins.size, checked }, null, 2));
  } else {
    for (const source of checked) {
      console.log(
        `${source.outcome.padEnd(8)} ${source.pipeline}/${source.sourceId} (${source.adapter})`,
      );
      for (const entry of source.urls) {
        if (entry.outcome !== "allowed" || source.outcome !== "allowed") {
          console.log(
            `           ${entry.outcome}: ${entry.detail ?? entry.url}`,
          );
        }
      }
      if (source.urls.length === 0) {
        console.log("           no request was planned");
      }
    }
    const count = (outcome: Outcome) =>
      checked.filter((source) => source.outcome === outcome).length;
    console.log(
      `\n${checked.length} sources on ${origins.size} origins: ${count("allowed")} allowed, ${count("blocked")} blocked, ${count("unknown")} unknown`,
    );
  }
  if (checked.some((source) => source.outcome !== "allowed")) {
    process.exitCode = 1;
  }
}

await main();
