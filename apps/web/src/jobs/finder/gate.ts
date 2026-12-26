/**
 * A new source proves itself before it goes live: the refresh's own collector
 * reads it, the refresh's own rules decide what would be listed, and the
 * accuracy audit reads a sample of those postings back from their pages.
 * The verdict's reasons are written for a person who does not code.
 */
import { z } from "zod";

import { classifyJob, shownJob } from "../accuracy/classify";
import { sourceSample } from "../accuracy/sample";
import { type SourceObservation } from "../accuracy/sourceRead";
import { collectConfiguredSource } from "../acquisition";
import { canonicalizeText } from "../canonicalText";
import { parseCollectorConfig } from "../collectorConfigs";
import type { CollectorOptions } from "../collectors/adapter";
import type { CollectorResult } from "../collectors/types";
import { isEmployerNameOptedOut, isEmployerOptedOut } from "../employerOptOuts";
import { refreshJobFacts } from "../factsRefresh";
import { listableJobs } from "../refresh";
import { normalizedPublishedJobs } from "../refreshJobs";
import type { PublishedJob } from "../schema";
import type { SourceDefinition } from "../sourceDefinition";
import { admitCandidateSource } from "../sourceRegistry";

import { counted } from "@/lib/counted";
import type { CollectorFailureCode } from "@/lib/http/collectionFailure";
import { CAREER_SITE_HOSTS, CRAWL_DELAY_HOSTS } from "@/lib/http/hostThrottle";
import { isOutsideNewYork } from "@/places/geography";
import { jobKey } from "@/publicData/jobIds";

export type { SourceDefinition };

export interface GateVerdict {
  outcome: "pass" | "review" | "fail";
  /** Why, in words a person who does not code can read. */
  reasons: string[];
  collected: number;
  wnyPostings: number;
  sampled: number;
  verified: number;
  checkedAt: string;
}

/** One posting the source would publish, with the source's own words. */
export interface PreviewJob {
  title: string;
  url: string | null;
  place: string;
  pay: string | null;
  quote: string;
}

export interface GateResult extends GateVerdict {
  jobs: PreviewJob[];
}

export interface GateDeps {
  /** Every definition already in `sourceDefinitions.json`, plus this batch's. */
  registered: readonly SourceDefinition[];
  /**
   * Careers pages a person has approved: those in the file alone. The rest of
   * the batch are candidates, and none of them counts. Counted from
   * `registered` when left out.
   */
  approvedCareersPages?: number;
  collect?: typeof collectConfiguredSource;
  /** Picks openings on an employer's own page; without it that read is partial. */
  judge?: CollectorOptions["judge"];
  /** Reads one posting's own page, as the accuracy audit does. */
  readPosting: (job: {
    url: string | null;
    applicationUrl: string | null;
  }) => Promise<SourceObservation>;
  /** The visible text of the board's own page; null when unreadable. */
  readBoardText: (url: string) => Promise<string | null>;
  now: Date;
  /** The registered source this definition would replace (a repair). */
  replaces?: string | undefined;
}

/** Jacob's rule: a person approves the first this many `careers-page` sources. */
export const CAREERS_PAGE_APPROVALS_NEEDED = 50;
const SAMPLE_SIZE = 5;
const MAX_PREVIEW_JOBS = 25;
const QUOTE_CHARS = 280;

/**
 * Approved `careers-page` sources, counted from the registry itself: until the
 * limit is reached none can be registered without a person's approval, so
 * every one in the file is an approval.
 */
export function approvedCareersPages(
  registered: readonly SourceDefinition[],
): number {
  return registered.filter(
    (entry) => entry.collector?.adapter === "careers-page",
  ).length;
}

/** True while a passing `careers-page` source still needs a person's yes. */
export function needsApproval(
  definition: SourceDefinition,
  approved: number,
): boolean {
  return (
    definition.collector?.adapter === "careers-page" &&
    approved < CAREERS_PAGE_APPROVALS_NEEDED
  );
}

/** Fields that say how much to read or what to call it, not which board. */
const NOT_BOARD_FIELDS = new Set([
  "adapter",
  "opportunityKind",
  "organizationAliases",
  "maxPages",
  "maxJobs",
  "pageSize",
  "includeDetails",
  "searchText",
]);

/** Two definitions with the same key read the same board. */
export function boardKey(definition: SourceDefinition): string | null {
  const collector = definition.collector;
  if (!collector) {
    return null;
  }
  const fields = Object.entries(collector)
    .filter(([name]) => !NOT_BOARD_FIELDS.has(name))
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([name, value]) => {
      const text = z.string().safeParse(value);
      return [
        name,
        text.success ? text.data.toLowerCase().replace(/\/+$/u, "") : value,
      ];
    });
  return JSON.stringify([collector.adapter, fields]);
}

const LEGAL_WORDS = new Set([
  "inc",
  "llc",
  "llp",
  "corp",
  "corporation",
  "co",
  "company",
  "ltd",
  "the",
  "of",
  "and",
]);

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/&/gu, " and ")
    .split(/[^a-z0-9]+/u)
    .filter(Boolean);
}

function names(definition: SourceDefinition): string[] {
  const aliases = definition.collector?.["organizationAliases"];
  // A few paused definitions name no organization.
  return [
    definition.source.organization,
    ...(Array.isArray(aliases) ? aliases.map(String) : []),
  ].filter(Boolean);
}

/** True when `text` names the employer, under its name or an alias. */
export function namesEmployer(
  text: string,
  definition: SourceDefinition,
): boolean {
  const found = new Set(words(text));
  const squashed = words(text).join("");
  return names(definition).some((name) => {
    const plain = name.replace(/\([^)]*\)/gu, " ");
    const distinct = words(plain).filter((word) => !LEGAL_WORDS.has(word));
    return (
      distinct.length > 0 &&
      (distinct.every((word) => found.has(word)) ||
        (distinct.join("").length >= 6 && squashed.includes(distinct.join(""))))
    );
  });
}

function plainName(value: string): string {
  return canonicalizeText(value) ?? value.toLowerCase();
}

/** Why the definition may not be read at all, or null. No network. */
function refusedBeforeReading(
  definition: SourceDefinition,
  deps: GateDeps,
): string | null {
  const { source } = definition;
  const own = names(definition);
  if (own.some((name) => isEmployerNameOptedOut(name))) {
    return `${source.organization} asked us not to list its jobs.`;
  }
  const others = deps.registered.filter(
    (entry) => entry.source.sourceId !== deps.replaces,
  );
  const key = boardKey(definition);
  const wanted = new Set(own.map(plainName));
  const match = others.find(
    (entry) =>
      entry.source.sourceId === source.sourceId ||
      (key !== null && boardKey(entry) === key) ||
      names(entry).some((name) => wanted.has(plainName(name))),
  );
  if (match?.paused) {
    return `We paused ${match.source.organization} on ${match.paused.pausedOn}: ${match.paused.reason}.`;
  }
  if (match) {
    return `We already read this: ${match.source.organization} is registered (${match.source.sourceId}).`;
  }
  return null;
}

/** What a collector's failure means, in plain words. */
const FAILURE_WORDS = new Map<CollectorFailureCode, string>([
  ["robots_disallowed", "The site's robots.txt says not to read it."],
  [
    "robots_unavailable",
    "The site's robots.txt could not be read, so we do not know the rules.",
  ],
  ["challenged", "The site answers automated readers with a bot check."],
  ["unapproved_host", "Its postings link outside the hosts the setup allows."],
  ["truncated", "We could not read the whole list."],
  ["timeout", "The site did not answer in time."],
  ["fetch", "We could not connect to the site."],
  ["http", "The site answered with an error."],
]);

function readFailure(result: CollectorResult): string {
  const failure = [...result.failures, ...result.detailFailures][0];
  const words =
    (failure && FAILURE_WORDS.get(failure.code)) ??
    "We could not read the whole board.";
  const detail = result.accounted?.reason ?? failure?.message;
  return detail ? `${words} (${detail.slice(0, 200)})` : words;
}

/** Hosts read page by page have to be paced, or the test suite stops the build. */
const PACED_ADAPTERS = new Map([
  ["direct-employers", "siteUrl"],
  ["extra-space-careers", "siteUrl"],
  ["phenom-career-site", "siteUrl"],
  ["eightfold-career-site", "siteUrl"],
  ["talentbrew-location-pages", "siteUrl"],
  ["target-job-search", "siteUrl"],
  ["paradox-career-site", "siteUrl"],
  ["loxo-board", "boardUrl"],
  ["jsonld-sitemap", "sitemapUrl"],
]);

function unpacedHost(definition: SourceDefinition): string | null {
  const field = PACED_ADAPTERS.get(definition.collector?.adapter ?? "");
  const url = z.url().safeParse(field && definition.collector?.[field]);
  if (!url.success) {
    return null;
  }
  const host = new URL(url.data).hostname;
  return CAREER_SITE_HOSTS.has(host) || CRAWL_DELAY_HOSTS.has(host)
    ? null
    : host;
}

/** Settings that show a slice of a bigger board, where zero proves little. */
function narrowed(definition: SourceDefinition): boolean {
  return [
    "appliedFacets",
    "locationFilters",
    "states",
    "locations",
    "locationQuery",
    "locationSearch",
    "keyword",
  ].some((name) => definition.collector?.[name] !== undefined);
}

function previewJob(job: PublishedJob): PreviewJob {
  const text = (job.description ?? "").replace(/\s+/gu, " ").trim();
  return {
    title: job.title ?? "(no title)",
    url: job.applicationUrl ?? job.url,
    place: job.location.original ?? job.location.display ?? "(no place stated)",
    pay: job.compensation?.original ?? null,
    quote: text.length > QUOTE_CHARS ? `${text.slice(0, QUOTE_CHARS)}…` : text,
  };
}

/** Errors that mean the listing itself would mislead someone. */
const SERIOUS_ERRORS = new Set([
  "closed",
  "title",
  "location",
  "pay-wrong",
  "apply-link",
]);

interface SampleCheck {
  sampled: number;
  verified: number;
  /** A problem that fails the source, one that needs a person, or neither. */
  outcome: "pass" | "review" | "fail";
  reason: string;
}

async function checkSample(
  jobs: readonly PublishedJob[],
  sourceId: string,
  deps: GateDeps,
): Promise<SampleCheck> {
  const sample = sourceSample(jobs, [sourceId], SAMPLE_SIZE, sourceId);
  const checkedOn = deps.now.toISOString().slice(0, 10);
  const described = new Set(
    jobs.filter((job) => job.description?.trim()).map(jobKey),
  );
  // `verified` counts postings with nothing wrong on the page.
  let verified = 0;
  let read = 0;
  const serious: string[] = [];
  const minor: string[] = [];
  const unread: string[] = [];
  for (const job of sample) {
    const result = classifyJob(
      shownJob(job, described),
      await deps.readPosting(job),
      checkedOn,
    );
    if (result.verdict === "unverifiable") {
      unread.push(result.reason);
      continue;
    }
    read += 1;
    if (
      result.verdict === "exact" ||
      !result.errors.some((error) => SERIOUS_ERRORS.has(error.type))
    ) {
      verified += 1;
    }
    if (result.verdict === "exact") {
      continue;
    }
    for (const error of result.errors) {
      (SERIOUS_ERRORS.has(error.type) ? serious : minor).push(
        `"${job.title}": ${error.type} (we would show "${error.shown}", the page says "${error.source}")`,
      );
    }
  }
  const base = { sampled: sample.length, verified };
  if (read === 0) {
    return {
      ...base,
      outcome: "review",
      reason: `We could not open any of the ${counted(sample.length, "sampled posting")} to check it (${[...new Set(unread)].join(", ")}).`,
    };
  }
  const summary = `${verified} of ${counted(read, "posting")} we opened had nothing wrong against its page.`;
  if (serious.length >= 2) {
    return {
      ...base,
      outcome: "fail",
      reason: `${summary} Wrong: ${serious.slice(0, 3).join("; ")}.`,
    };
  }
  if (serious.length === 1) {
    return {
      ...base,
      outcome: "review",
      reason: `${summary} Check: ${serious[0]}.`,
    };
  }
  // A detail we show less of than the page does is a gap, not a falsehood.
  return {
    ...base,
    outcome: "pass",
    reason:
      minor.length > 0
        ? `${summary} Nothing wrong; we show less than the page does in places, for example ${minor[0]}.`
        : summary,
  };
}

const RANK = { pass: 0, review: 1, fail: 2 } as const;

export async function gateCandidate(
  definition: SourceDefinition,
  deps: GateDeps,
): Promise<GateResult> {
  const checkedAt = deps.now.toISOString();
  const result: GateResult = {
    outcome: "pass",
    reasons: [],
    collected: 0,
    wnyPostings: 0,
    sampled: 0,
    verified: 0,
    checkedAt,
    jobs: [],
  };
  const note = (outcome: GateVerdict["outcome"], reason: string) => {
    if (RANK[outcome] > RANK[result.outcome]) {
      result.outcome = outcome;
    }
    result.reasons.push(reason);
  };
  const { source, collector } = definition;
  let config;
  try {
    config = parseCollectorConfig(source, collector);
  } catch (error) {
    note(
      "fail",
      `The setup is not one we can read: ${error instanceof Error ? error.message.slice(0, 300) : String(error)}`,
    );
    return result;
  }
  const refused = refusedBeforeReading(definition, deps);
  if (refused) {
    note("fail", refused);
    return result;
  }
  let forget: () => void;
  try {
    forget = admitCandidateSource(source, definition.policy);
  } catch {
    note("fail", "The setup's trust settings (policy) are not valid.");
    return result;
  }
  try {
    await readAndJudge(definition, config, deps, result, note);
  } finally {
    forget();
  }
  return result;
}

async function readAndJudge(
  definition: SourceDefinition,
  config: ReturnType<typeof parseCollectorConfig>,
  deps: GateDeps,
  verdict: GateResult,
  note: (outcome: GateVerdict["outcome"], reason: string) => void,
): Promise<void> {
  const { source, policy } = definition;
  let read: CollectorResult;
  try {
    read = await (deps.collect ?? collectConfiguredSource)(config, {
      judge: deps.judge,
    });
  } catch (error) {
    note(
      "fail",
      `We could not read it: ${error instanceof Error ? error.message.slice(0, 300) : String(error)}`,
    );
    return;
  }
  const failures = [...read.failures, ...read.detailFailures];
  if (
    failures.some((failure) =>
      ["robots_disallowed", "robots_unavailable", "challenged"].includes(
        failure.code,
      ),
    )
  ) {
    note("fail", readFailure(read));
    return;
  }
  if (failures.some((failure) => failure.code === "organization_mismatch")) {
    note("fail", "The board's postings name a different employer.");
    return;
  }
  const status = read.accounted
    ? read.accounted.complete
      ? "complete"
      : "partial"
    : read.status;
  if (status === "failed") {
    note("fail", readFailure(read));
    return;
  }
  const collected = normalizedPublishedJobs(
    read.jobs,
    verdict.checkedAt,
    config,
  );
  // The refresh's own reading of pay and the rest from each description; no
  // model is called, so nothing here costs money.
  const { jobs: listed } = await refreshJobFacts(listableJobs(collected), [], {
    run: null,
    now: deps.now,
  });
  verdict.collected = read.jobs.length;
  verdict.wnyPostings = listed.length;
  verdict.jobs = listed.slice(0, MAX_PREVIEW_JOBS).map(previewJob);
  if (collected.some((job) => isEmployerOptedOut(job))) {
    note(
      "fail",
      "Some postings are from an employer that asked not to be listed.",
    );
    return;
  }
  if (read.jobs.length > 0 && listed.length === 0) {
    note(
      "fail",
      policy["localInventory"] === true
        ? `The board has ${counted(read.jobs.length, "opening")}, but none is complete enough to publish.`
        : `None of the ${counted(read.jobs.length, "opening")} is in Western New York.`,
    );
    return;
  }
  if (status === "partial") {
    note("review", `We read only part of the board. ${readFailure(read)}`);
  }

  const boardText = await deps.readBoardText(source.sourceUrl);
  const corpus = [
    boardText ?? "",
    ...read.jobs.map((job) => `${job.title ?? ""} ${job.description ?? ""}`),
  ].join("\n");
  const named = namesEmployer(corpus, definition);
  if (!named) {
    note(
      "review",
      `Nothing on the board or its postings says "${source.organization}", so it may belong to another company.`,
    );
  }

  // Left out by the collector, so an "empty" board may not be empty.
  const unusable = read.evidence?.noPostingCount ?? 0;
  const mostlyUnusable = unusable > 0 && unusable * 4 >= read.jobs.length;
  if (mostlyUnusable) {
    note(
      "review",
      `It also lists ${counted(unusable, "local opening")} whose pages give no posting we can use, often because they name another company. Check which names the employer hires under.`,
    );
  }

  if (read.jobs.length === 0) {
    if (mostlyUnusable) {
      // Said above.
    } else if (definition.collector?.adapter === "careers-page") {
      note(
        "review",
        "The page lists nothing today. On an employer's own page that can also mean we failed to see the list.",
      );
    } else if (narrowed(definition)) {
      note(
        "review",
        "Nothing is open under the location filter, and a wrong filter looks the same.",
      );
    } else if (named && boardText !== null && status === "complete") {
      note(
        "pass",
        "Healthy board with nothing open today: its page answered, names the employer, and the whole read succeeded with no errors.",
      );
    } else {
      note(
        "review",
        "It reads as empty and we could not confirm from the board's page that it is this employer's.",
      );
    }
  } else {
    const elsewhere =
      policy["localInventory"] === true
        ? collected.filter((job) =>
            isOutsideNewYork(
              job.location.original ?? job.location.display ?? "",
            ),
          ).length
        : 0;
    if (elsewhere > 0) {
      note(
        "review",
        `The setup says every opening is local, but ${counted(elsewhere, "posting")} names a place outside New York.`,
      );
    }
    const vague =
      policy["localInventory"] === true
        ? collected.filter(({ location }) =>
            /^(?:US|USA|United States|Remote)$/iu.test(
              (location.original ?? location.display ?? "").trim(),
            ),
          ).length
        : 0;
    if (vague > 0) {
      note(
        "review",
        `The setup says every opening is local, but ${counted(vague, "posting")} names only the country.`,
      );
    }
    const sample = await checkSample(listed, source.sourceId, deps);
    verdict.sampled = sample.sampled;
    verdict.verified = sample.verified;
    note(
      sample.outcome,
      `${counted(listed.length, "Western New York opening")} of ${read.jobs.length} read. ${sample.reason}`,
    );
  }

  const host = unpacedHost(definition);
  if (host) {
    note(
      "review",
      `A developer has to add ${host} to the slow-reading list (hostThrottle.ts) first.`,
    );
  }
  const approved =
    deps.approvedCareersPages ?? approvedCareersPages(deps.registered);
  if (verdict.outcome === "pass" && needsApproval(definition, approved)) {
    note(
      "review",
      `Passed every check. A person approves the first ${CAREERS_PAGE_APPROVALS_NEEDED} sources read from an employer's own careers page; ${approved} approved so far.`,
    );
  }
}
