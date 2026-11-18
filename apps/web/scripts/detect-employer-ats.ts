#!/usr/bin/env tsx
/**
 * Finds the hiring system behind each filed WNY employer we do not read yet:
 *
 *   pnpm jobs:detect                  the next 300 unread employers, largest first
 *   pnpm jobs:detect --limit=50       a smaller batch
 *   pnpm jobs:detect --only="MOOG"    one employer (filed name, any case)
 *   pnpm jobs:detect --force          re-check employers already checked
 *   pnpm jobs:detect --measure        count WNY postings on the candidates that
 *                                     an existing adapter reads and robots allows
 *
 * For each employer in src/data/employer-filings.json that no Job Source
 * reads (reports/employerCoverage.ts): one DuckDuckGo HTML search for
 * "{name} {city} NY" picks its website, the home page leads to its careers
 * page, and the careers page (and at most one link deeper) names the hiring
 * system. A second search, "{name} careers", runs only when that finds none.
 *
 * Polite by construction: one request at a time, at least a second between
 * requests to a host (four for the search engine), a 12-second timeout, every
 * URL (and every redirect hop) checked against its host's robots.txt first,
 * and no request the robots file refuses. Results are written after every
 * employer to src/data/employer-ats-candidates.json, so a stopped run resumes
 * where it stopped. Nothing here registers a source; a person reviews the
 * candidates and adds them to sourceDefinitions.json.
 */
import { lookup } from "node:dns/promises";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { z } from "zod";

import { collectConfiguredSource } from "../src/jobs/acquisition";
import type { RuntimeCollectorConfig } from "../src/jobs/collectorTypes";
import {
  candidateCollector,
  CollectorFieldsSchema,
  careersLinks,
  displayName,
  domainGuesses,
  hiringSystemFromUrl,
  CAREERS_PATH_GUESSES,
  hiringSystemsInPage,
  isPlanVehicle,
  isSearchChallenge,
  nameTokens,
  ownSiteJobListPrefix,
  pageIsEmployerSite,
  urlNamesEmployer,
  PENDING_ADAPTERS,
  registeredBoardKeys,
  searchResultUrls,
  sectorForBusinessCode,
  slug,
  websiteFromResults,
  wnyFacetValues,
  wordpressApiRoot,
  wordpressJobPostType,
  type CandidateCollector,
  type CollectorFields,
  type HiringSystem,
  type HiringSystemMatch,
  WordPressTypesSchema,
  WorkdayFacetsSchema,
} from "../src/jobs/employerAts";
import { SectorSchema } from "../src/jobs/schema";
import { isWnyLocationText } from "../src/jobs/geography";
import { normalizeJobPosting } from "../src/jobs/normalize";
import definitions from "../src/jobs/sourceDefinitions.json";
import { readEmployerNames } from "../src/jobs/sourceRegistry";
import {
  EmployerFilingsSchema,
  filedOrganizationName,
  type EmployerFiling,
} from "../src/organizations/employerFilings";
import { employerCoverage } from "../src/reports/employerCoverage";
import {
  DEFAULT_USER_AGENT,
  type CollectorFetcher,
} from "@/lib/http/collectionTypes";
import {
  createRobotsGuard,
  robotsRefusalMessage,
  type RobotsGuard,
} from "@/lib/http/robots";

import { atomicJsonWrite } from "./atomic-write";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const FILINGS = join(appRoot, "src", "data", "employer-filings.json");
const OUTPUT = join(appRoot, "src", "data", "employer-ats-candidates.json");

const USER_AGENT = `Mozilla/5.0 (compatible; ${DEFAULT_USER_AGENT}; +https://buffaloprojects.com/data/jobs)`;
const TIMEOUT_MS = 12_000;
const HOST_GAP_MS = 1_000;
const SEARCH_GAP_MS = 15_000;
const SEARCH_HOST = "html.duckduckgo.com";
const MAX_BYTES = 3_000_000;
const MAX_REDIRECTS = 5;

const argument = (name: string) =>
  process.argv
    .find((value) => value.startsWith(`--${name}=`))
    ?.slice(name.length + 3);
const LIMIT = Number(argument("limit") ?? 300);
const ONLY = argument("only")?.toLowerCase() ?? null;
const FORCE = process.argv.includes("--force");
const MEASURE = process.argv.includes("--measure");

const RobotsSchema = z.object({
  outcome: z.enum(["allowed", "blocked", "unknown", "not-checked"]),
  urls: z.array(
    z.object({
      url: z.string(),
      outcome: z.string(),
      detail: z.string().nullable(),
    }),
  ),
});

const MeasurementSchema = z.object({
  measuredAt: z.string(),
  /** The total the source itself reported, unfiltered, when it gives one. */
  sourceTotal: z.number().int().nullable(),
  /** Postings the adapter returned. */
  collected: z.number().int(),
  /** Of those, postings whose stated location is a WNY place. */
  wnyPostings: z.number().int(),
  failures: z.array(z.string()),
  sampleUrls: z.array(z.string()),
});

const SourceDefinitionSchema = z.object({
  source: z.object({
    sourceId: z.string(),
    organization: z.string(),
    sourceUrl: z.string(),
    sourceTier: z.literal("canonical-employer"),
    sector: SectorSchema.nullable(),
    geography: z.string(),
    platform: z.string(),
    verifiedAt: z.string(),
  }),
  collector: CollectorFieldsSchema,
  policy: z.object({
    automatic: z.boolean(),
    authoritative: z.boolean(),
    localInventory: z.boolean(),
    wnyCompany: z.boolean(),
  }),
});
type SourceDefinition = z.infer<typeof SourceDefinitionSchema>;

const CheckSchema = z.object({
  name: z.string(),
  city: z.string(),
  businessCode: z.string().nullable(),
  activeParticipants: z.number().int(),
  checkedAt: z.string(),
  website: z.object({ url: z.string(), how: z.string() }).nullable(),
  careersUrl: z.string().nullable(),
  systems: z.array(
    z.object({ system: z.string(), url: z.string(), evidence: z.string() }),
  ),
  /** The system the candidate stands on, when one was found. */
  system: z.string().nullable(),
  status: z.enum([
    "candidate",
    "already-registered",
    "waits-on-adapter",
    "no-adapter",
    "needs-board-url",
    "robots-blocked",
    "no-system-found",
    "no-website-found",
    "plan-vehicle",
  ]),
  waitsOn: z.string().nullable(),
  registeredAs: z.string().nullable(),
  robots: RobotsSchema,
  candidate: SourceDefinitionSchema.nullable(),
  measurement: MeasurementSchema.nullable(),
  notes: z.array(z.string()),
});
type Check = z.infer<typeof CheckSchema>;

const OutputSchema = z.object({
  generatedAt: z.string(),
  method: z.string(),
  userAgent: z.string(),
  employers: z.array(CheckSchema),
});
type Output = z.infer<typeof OutputSchema>;

const METHOD =
  "Unread employers from src/data/employer-filings.json, largest plan first (participant counts rank only; they are plan-wide, not local headcount). Website: the best-named non-directory host among DuckDuckGo HTML results for '{name} {city} NY'. Careers page: the home page's best careers link. Hiring system: URLs and markup on the careers page and one link deeper; a second search '{name} careers' runs when none is found. robots.txt is read for every host and every URL is checked before it is fetched. Candidates are for review; nothing is registered by this script.";

// ---------------------------------------------------------------- fetching

const describeError = (error: Error | string): string =>
  error instanceof Error ? error.message : String(error);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const lastRequest = new Map<string, number>();

async function hostGap(host: string): Promise<void> {
  const gap = host === SEARCH_HOST ? SEARCH_GAP_MS : HOST_GAP_MS;
  const wait = (lastRequest.get(host) ?? 0) + gap - Date.now();
  if (wait > 0) {
    await sleep(wait);
  }
  lastRequest.set(host, Date.now());
}

const robotsFetcher: CollectorFetcher = async (input, init) => {
  const host = new URL(input).hostname;
  await hostGap(host);
  return fetch(input, {
    ...init,
    headers: { "User-Agent": USER_AGENT, ...(init?.headers ?? {}) },
    signal: init?.signal ?? AbortSignal.timeout(TIMEOUT_MS),
  });
};
const robots: RobotsGuard = createRobotsGuard({
  fetcher: robotsFetcher,
  timeoutMs: TIMEOUT_MS,
});

class RobotsRefusal extends Error {
  constructor(
    readonly url: string,
    readonly detail: string,
    readonly blocked: boolean,
  ) {
    super(detail);
  }
}

interface Page {
  url: string;
  status: number;
  html: string;
}

/** GET one page, checking robots.txt for the URL and every redirect hop. */
async function getPage(url: string): Promise<Page> {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const verdict = await robots.check(current, USER_AGENT);
    if (!verdict.allowed) {
      throw new RobotsRefusal(
        current,
        robotsRefusalMessage(current, USER_AGENT, verdict),
        verdict.reason === "disallowed",
      );
    }
    await hostGap(new URL(current).hostname);
    const response = await fetch(current, {
      redirect: "manual",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.8",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      await response.body?.cancel();
      current = new URL(location, current).toString();
      continue;
    }
    const length = Number(response.headers.get("content-length") ?? 0);
    if (length > MAX_BYTES) {
      await response.body?.cancel();
      return { url: current, status: response.status, html: "" };
    }
    const html = (await response.text()).slice(0, MAX_BYTES);
    return { url: current, status: response.status, html };
  }
  throw new Error(`More than ${MAX_REDIRECTS} redirects from ${url}`);
}

async function tryPage(url: string, notes: string[]): Promise<Page | null> {
  try {
    const page = await getPage(url);
    if (page.status >= 400) {
      notes.push(`${url}: HTTP ${page.status}`);
      return null;
    }
    return page;
  } catch (error) {
    notes.push(
      error instanceof RobotsRefusal
        ? `robots: ${error.detail}`
        : `${url}: ${error instanceof Error ? error.message : String(error)}`,
    );
    return null;
  }
}

let searchPausedUntil = 0;

async function search(query: string, notes: string[]): Promise<string[]> {
  if (Date.now() < searchPausedUntil) {
    notes.push(
      `search skipped (search engine asked us to slow down): ${query}`,
    );
    return [];
  }
  const url = `https://${SEARCH_HOST}/html/?q=${encodeURIComponent(query)}`;
  const page = await tryPage(url, notes);
  if (page && page.status === 200 && !isSearchChallenge(page.html)) {
    const urls = searchResultUrls(page.html);
    if (urls.length === 0) {
      notes.push(`search returned no results: ${query}`);
    }
    return urls;
  }
  // A challenge means the engine wants fewer requests: stop searching a while.
  notes.push(
    `search engine challenged the request; searches paused 15 minutes: ${query}`,
  );
  searchPausedUntil = Date.now() + 15 * 60_000;
  return [];
}

// ---------------------------------------------------------------- robots plan

/** The URLs a collector would request, planned without sending any. */
async function plannedUrls(config: RuntimeCollectorConfig): Promise<string[]> {
  const urls: string[] = [];
  await collectConfiguredSource(config, {
    fetcher: () => Promise.reject(new Error("planning only")),
    robots: {
      check: (url) => {
        urls.push(url);
        return Promise.resolve({
          allowed: false,
          reason: "unavailable",
          robotsUrl: `${new URL(url).origin}/robots.txt`,
          detail: "planning only",
        });
      },
    },
    retries: 0,
  }).catch(() => undefined);
  return [...new Set(urls)];
}

async function robotsFor(urls: readonly string[]): Promise<Check["robots"]> {
  const checked: Check["robots"]["urls"] = [];
  for (const url of urls) {
    const verdict = await robots.check(url, USER_AGENT);
    checked.push(
      verdict.allowed
        ? { url, outcome: "allowed", detail: null }
        : {
            url,
            outcome: verdict.reason === "disallowed" ? "blocked" : "unknown",
            detail: robotsRefusalMessage(url, USER_AGENT, verdict),
          },
    );
  }
  const outcome =
    checked.length === 0
      ? "unknown"
      : checked.some((entry) => entry.outcome === "blocked")
        ? "blocked"
        : checked.some((entry) => entry.outcome === "unknown")
          ? "unknown"
          : "allowed";
  return { outcome, urls: checked };
}

// ---------------------------------------------------------------- detection

const boardKeys = registeredBoardKeys(definitions);

function runtimeConfig(definition: SourceDefinition): RuntimeCollectorConfig {
  const config = {
    ...definition.source,
    canonicalSourceId: definition.source.sourceId,
    ...definition.collector,
    source: definition.source,
  };
  // SAFETY: candidateCollector builds each adapter's collector fields from that
  // adapter's own config interface; the generator merges them the same way.
  return config as RuntimeCollectorConfig;
}

function sourceDefinition(
  filing: EmployerFiling,
  match: HiringSystemMatch,
  candidate: CandidateCollector,
  today: string,
): SourceDefinition {
  const organization = displayName(filedOrganizationName(filing.name));
  const sourceUrl = match.url;
  const host = new URL(sourceUrl).hostname.replace(/^www\./u, "");
  const board = candidate.collector.board
    ? `-${candidate.collector.board}`
    : "";
  return {
    source: {
      sourceId: slug(`${organization}-${host}${board}`),
      organization,
      sourceUrl,
      sourceTier: "canonical-employer",
      sector: sectorForBusinessCode(filing.businessCode),
      geography: `${filing.city}, Western New York`,
      platform: candidate.platform,
      verifiedAt: today,
    },
    collector: candidate.collector,
    policy: {
      automatic: true,
      authoritative: true,
      localInventory: false,
      wnyCompany: true,
    },
  };
}

const SYSTEM_PREFERENCE: readonly HiringSystem[] = [
  "workday",
  "greenhouse",
  "lever",
  "icims",
  "paylocity",
  "ukg",
  "successfactors",
  "peopleadmin",
  "pinpoint",
  "wordpress",
];

function rankSystems(
  matches: readonly HiringSystemMatch[],
): HiringSystemMatch[] {
  const rank = (match: HiringSystemMatch) => {
    const index = SYSTEM_PREFERENCE.indexOf(match.system);
    const usable = candidateCollector(match) ? 0 : 100;
    const pending = PENDING_ADAPTERS[match.system] ? 30 : 50;
    const ownSite =
      match.system === "jsonld" || match.system === "plain-html" ? 60 : 0;
    return usable + (index < 0 ? pending : index) + ownSite;
  };
  return [...matches].sort((left, right) => rank(left) - rank(right));
}

async function resolves(host: string): Promise<boolean> {
  try {
    await lookup(host);
    return true;
  } catch {
    return false;
  }
}

/** An own-site job list: WordPress REST when the site exposes a job post type. */
async function ownSiteSystem(
  page: Page,
  notes: string[],
): Promise<HiringSystemMatch | null> {
  const prefix = ownSiteJobListPrefix(page.html, page.url);
  const root = prefix ? wordpressApiRoot(page.html, page.url) : null;
  if (!prefix) {
    return null;
  }
  if (root) {
    const types = await tryPage(`${root}/wp/v2/types`, notes);
    let postType: string | null = null;
    try {
      const parsed = types
        ? WordPressTypesSchema.safeParse(JSON.parse(types.html))
        : null;
      postType = parsed?.success ? wordpressJobPostType(parsed.data) : null;
    } catch {
      postType = null;
    }
    if (postType) {
      return {
        system: "wordpress",
        url: `${root}/wp/v2/${postType}`,
        evidence: "url",
      };
    }
  }
  return { system: "plain-html", url: page.url, evidence: "markup" };
}

interface SweepRow {
  employer: string;
  careers_url?: string;
}
const SWEEP = join(
  appRoot,
  "..",
  "..",
  "founder",
  "research",
  "employer-sweep-2026-11-13",
  "merged.json",
);
const sweepRows: SweepRow[] = existsSync(SWEEP)
  ? (JSON.parse(readFileSync(SWEEP, "utf8")) as SweepRow[])
  : [];

/** A careers URL the 11/13 hand sweep recorded for this employer, if any. */
function sweepHint(name: string): string | null {
  const tokens = nameTokens(name);
  if (tokens.length === 0) {
    return null;
  }
  const row = sweepRows.find((entry) => {
    const theirs = nameTokens(entry.employer.replace(/\([^)]*\)/gu, " "));
    return (
      theirs.length > 0 &&
      theirs.slice(0, tokens.length).join(" ") === tokens.join(" ")
    );
  });
  const url = row?.careers_url?.split(/\s+/u)[0];
  return url && /^https?:\/\//u.test(url) ? url : null;
}

async function detect(filing: EmployerFiling, today: string): Promise<Check> {
  const notes: string[] = [];
  const name = filedOrganizationName(filing.name);
  const systems: HiringSystemMatch[] = [];
  const addSystems = (found: readonly HiringSystemMatch[]) => {
    for (const match of found) {
      if (
        !systems.some(
          (known) => known.system === match.system && known.url === match.url,
        )
      ) {
        systems.push(match);
      }
    }
  };

  if (isPlanVehicle(filing.name)) {
    return {
      name: filing.name,
      city: filing.city,
      businessCode: filing.businessCode,
      activeParticipants: filing.activeParticipants,
      checkedAt: new Date().toISOString(),
      website: null,
      careersUrl: null,
      systems: [],
      system: null,
      status: "plan-vehicle",
      waitsOn: null,
      registeredAs: null,
      robots: { outcome: "not-checked", urls: [] },
      candidate: null,
      measurement: null,
      notes: [
        "sponsor is a union committee or benefits vehicle, not a hiring employer",
      ],
    };
  }
  // A search result counts only when its URL carries the employer's name:
  // a result can be another employer's board.
  const fromResults = (urls: readonly string[]) =>
    urls.flatMap((url): HiringSystemMatch[] => {
      const system = hiringSystemFromUrl(url);
      return system && urlNamesEmployer(url, name)
        ? [{ system, url, evidence: "url" }]
        : [];
    });

  // 1. The employer's website: a guessed domain whose home page names the
  // employer and New York, else the best-named search result.
  let website: Check["website"] = null;
  let home: Page | null = null;
  const guessNotes: string[] = [];
  for (const domain of domainGuesses(filing.name, filing.businessCode)) {
    const host = (await resolves(domain))
      ? domain
      : (await resolves(`www.${domain}`))
        ? `www.${domain}`
        : null;
    if (!host) {
      continue;
    }
    const page = await tryPage(`https://${host}/`, guessNotes);
    if (page && !pageIsEmployerSite(page.html, name, filing.city)) {
      guessNotes.push(`${host}: home page does not name the employer`);
    }
    if (page && pageIsEmployerSite(page.html, name, filing.city)) {
      website = {
        url: `https://${new URL(page.url).hostname}/`,
        how: `domain ${domain}; its home page names the employer and New York`,
      };
      home = page;
      break;
    }
  }
  let searchSystems: HiringSystemMatch[] = [];
  if (!website) {
    notes.push(...guessNotes.map((note) => `domain guess: ${note}`));
    const results = await search(`${name} ${filing.city} NY`, notes);
    searchSystems = fromResults(results);
    const found = websiteFromResults(results, name);
    if (found) {
      website = {
        url: found.url,
        how: `search result, name match ${found.score.toFixed(2)}`,
      };
      home = await tryPage(found.url, notes);
    }
  }

  // 2. The careers page and at most one page deeper.
  let careersUrl: string | null = null;
  const readCareersPage = async (page: Page): Promise<boolean> => {
    const onPage = hiringSystemsInPage(page.html, page.url);
    addSystems(onPage);
    const own = await ownSiteSystem(page, notes);
    if (own) {
      addSystems([own]);
    }
    // An own-site list or JSON-LD alone keeps looking one page deeper, where
    // a hiring system's board is often linked.
    return (
      onPage.some((match) => match.system !== "jsonld") ||
      own?.system === "wordpress"
    );
  };
  if (home) {
    const homePage = home;
    addSystems(
      hiringSystemsInPage(homePage.html, homePage.url).filter(
        (match) => match.system !== "jsonld",
      ),
    );
    const links = careersLinks(homePage.html, homePage.url, "home");
    if (links.length === 0) {
      for (const path of CAREERS_PATH_GUESSES) {
        const page = await tryPage(new URL(path, homePage.url).toString(), []);
        if (page && careersLinks(page.html, page.url, "careers").length > 0) {
          links.push(page.url);
          notes.push(`careers page found at ${path}; the home page links none`);
          break;
        }
      }
    }
    for (const link of links.slice(0, 2)) {
      const linkSystem = hiringSystemFromUrl(link);
      if (linkSystem) {
        careersUrl ??= link;
        addSystems([{ system: linkSystem, url: link, evidence: "url" }]);
        break;
      }
      const careers = await tryPage(link, notes);
      if (!careers) {
        continue;
      }
      careersUrl ??= careers.url;
      if (await readCareersPage(careers)) {
        break;
      }
      const deeper = careersLinks(careers.html, careers.url, "careers").find(
        (url) => url !== careers.url && url !== homePage.url,
      );
      const deeperSystem = deeper ? hiringSystemFromUrl(deeper) : null;
      if (deeper && deeperSystem) {
        addSystems([{ system: deeperSystem, url: deeper, evidence: "url" }]);
      } else if (deeper) {
        const next = await tryPage(deeper, notes);
        if (next) {
          await readCareersPage(next);
        }
      }
      break;
    }
  }

  // 3. The careers page an earlier hand sweep recorded, read again here.
  const hint = sweepHint(name);
  if (systems.length === 0 && hint) {
    const hintSystem = hiringSystemFromUrl(hint);
    if (hintSystem) {
      addSystems([{ system: hintSystem, url: hint, evidence: "url" }]);
    } else {
      const page = await tryPage(hint, notes);
      if (page) {
        careersUrl ??= page.url;
        await readCareersPage(page);
      }
    }
    if (systems.length > 0) {
      notes.push(`careers page from the 11/13 employer sweep: ${hint}`);
    }
  }

  // 4. Search results that name a hiring system count only when the
  // employer's own pages named none.
  if (systems.length === 0) {
    addSystems(searchSystems);
  }
  if (systems.length === 0) {
    addSystems(fromResults(await search(`${name} careers`, notes)));
    if (systems.length > 0) {
      notes.push(
        "system found only through a careers search; confirm it is this employer's board",
      );
    }
  }

  const ranked = rankSystems(systems);
  const primary = ranked[0] ?? null;
  const base: Omit<
    Check,
    "status" | "robots" | "candidate" | "waitsOn" | "registeredAs" | "system"
  > = {
    name: filing.name,
    city: filing.city,
    businessCode: filing.businessCode,
    activeParticipants: filing.activeParticipants,
    checkedAt: new Date().toISOString(),
    website,
    careersUrl,
    systems: ranked,
    measurement: null,
    notes,
  };
  const none = {
    robots: { outcome: "not-checked" as const, urls: [] },
    candidate: null,
    waitsOn: null,
    registeredAs: null,
  };
  if (!primary) {
    return {
      ...base,
      ...none,
      system: null,
      status: website ? "no-system-found" : "no-website-found",
    };
  }
  const candidate = candidateCollector(primary);
  if (candidate) {
    const registeredAs = boardKeys.get(candidate.boardKey) ?? null;
    const definition = sourceDefinition(filing, primary, candidate, today);
    const checkedRobots = await robotsFor(
      await plannedUrls(runtimeConfig(definition)),
    );
    return {
      ...base,
      system: primary.system,
      status: registeredAs
        ? "already-registered"
        : checkedRobots.outcome === "blocked"
          ? "robots-blocked"
          : "candidate",
      waitsOn: null,
      registeredAs,
      robots: checkedRobots,
      candidate: definition,
    };
  }
  const checkedRobots = await robotsFor([primary.url]);
  const waitsOn = PENDING_ADAPTERS[primary.system] ?? null;
  const hasAdapter = SYSTEM_PREFERENCE.includes(primary.system);
  return {
    ...base,
    system: primary.system,
    status:
      checkedRobots.outcome === "blocked"
        ? "robots-blocked"
        : waitsOn
          ? "waits-on-adapter"
          : hasAdapter
            ? "needs-board-url"
            : "no-adapter",
    waitsOn,
    registeredAs: null,
    robots: checkedRobots,
    candidate: null,
  };
}

// ---------------------------------------------------------------- measuring

const isWnyFacet = (descriptor: string) =>
  isWnyLocationText(descriptor) ||
  (/\b(?:NY|New York)\b/u.test(descriptor) &&
    isWnyLocationText(
      descriptor.replace(/^US[-\s]?NY[-\s]?/u, "").concat(", NY"),
    ));

const WorkdaySearchSchema = z.object({
  facets: WorkdayFacetsSchema.optional(),
  total: z.number().int().nullish(),
});

async function workdayFacets(collector: CollectorFields): Promise<{
  facetParameter: string;
  ids: string[];
  count: number;
  total: number | null;
} | null> {
  const url = `${collector.host ?? ""}/wday/cxs/${collector.tenant ?? ""}/${collector.board ?? ""}/jobs`;
  const verdict = await robots.check(url, USER_AGENT);
  if (!verdict.allowed) {
    return null;
  }
  await hostGap(new URL(url).hostname);
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
      "Accept-Language": "en-US",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      appliedFacets: {},
      limit: 1,
      offset: 0,
      searchText: "",
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    return null;
  }
  const payload = WorkdaySearchSchema.safeParse(await response.json());
  const found = payload.success
    ? wnyFacetValues(payload.data.facets ?? [], isWnyFacet)
    : null;
  return found && payload.success
    ? { ...found, total: payload.data.total ?? null }
    : null;
}

async function measure(check: Check): Promise<Check> {
  if (!check.candidate) {
    return check;
  }
  const definition = check.candidate;
  const failures: string[] = [];
  if (definition.collector.adapter === "workday-cxs") {
    const facets = await workdayFacets(definition.collector).catch(
      (error: Error) => {
        failures.push(`facets: ${describeError(error)}`);
        return null;
      },
    );
    if (!facets) {
      return {
        ...check,
        measurement: {
          measuredAt: new Date().toISOString(),
          sourceTotal: null,
          collected: 0,
          wnyPostings: 0,
          failures: [...failures, "no WNY location facet on the board"],
          sampleUrls: [],
        },
      };
    }
    definition.collector.appliedFacets = {
      [facets.facetParameter]: facets.ids,
    };
  }
  const config = runtimeConfig({
    ...definition,
    collector: { ...definition.collector, includeDetails: false },
  });
  const result = await collectConfiguredSource(config, {
    userAgent: DEFAULT_USER_AGENT,
    timeoutMs: 30_000,
    retries: 0,
  }).catch((error: Error) => {
    failures.push(describeError(error));
    return null;
  });
  const wny = (result?.jobs ?? []).filter((raw) => {
    const posting = normalizeJobPosting({
      ...raw,
      source: definition.source,
      sourceId: definition.source.sourceId,
    });
    const { original, display, city, region } = posting.location;
    return isWnyLocationText(
      [original, display, [city, region].filter(Boolean).join(", ")]
        .filter(Boolean)
        .join("; "),
    );
  });
  return {
    ...check,
    candidate: definition,
    measurement: {
      measuredAt: new Date().toISOString(),
      sourceTotal: result?.evidence?.sourceTotal ?? null,
      collected: result?.jobs.length ?? 0,
      wnyPostings: wny.length,
      failures: [
        ...failures,
        ...(result?.failures ?? []).map(
          (failure) => `${failure.kind}: ${failure.message}`,
        ),
      ],
      sampleUrls: wny
        .slice(0, 2)
        .map((posting) => posting.url ?? "")
        .filter(Boolean),
    },
  };
}

// ---------------------------------------------------------------- main

function readOutput(): Output {
  if (!existsSync(OUTPUT)) {
    return {
      generatedAt: new Date().toISOString(),
      method: METHOD,
      userAgent: USER_AGENT,
      employers: [],
    };
  }
  return OutputSchema.parse(JSON.parse(readFileSync(OUTPUT, "utf8")));
}

function save(output: Output): void {
  output.generatedAt = new Date().toISOString();
  output.method = METHOD;
  output.userAgent = USER_AGENT;
  atomicJsonWrite(OUTPUT, output);
}

async function main(): Promise<void> {
  const filings = EmployerFilingsSchema.parse(
    JSON.parse(readFileSync(FILINGS, "utf8")),
  );
  const coverage = employerCoverage(filings, readEmployerNames());
  const output = readOutput();
  const checked = new Map(output.employers.map((entry) => [entry.name, entry]));
  const today = new Date().toISOString().slice(0, 10);

  if (MEASURE) {
    for (const [index, entry] of output.employers.entries()) {
      if (
        entry.status !== "candidate" ||
        entry.robots.outcome !== "allowed" ||
        (entry.measurement && !FORCE) ||
        (ONLY && !entry.name.toLowerCase().includes(ONLY))
      ) {
        continue;
      }
      const measured = await measure(entry);
      output.employers[index] = measured;
      save(output);
      console.log(
        `measured ${entry.name}: ${measured.measurement?.wnyPostings ?? 0} WNY of ${measured.measurement?.collected ?? 0}${measured.measurement?.failures.length ? ` (${measured.measurement.failures[0]})` : ""}`,
      );
    }
    return;
  }

  // One check per organization: a company that files several plans is one employer.
  const seen = new Set<string>();
  const queue = coverage.unread.filter((filing) => {
    const key = slug(filedOrganizationName(filing.name));
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return ONLY ? filing.name.toLowerCase().includes(ONLY) : true;
  });
  let done = 0;
  for (const filing of queue) {
    if (done >= LIMIT) {
      break;
    }
    if (checked.has(filing.name) && !FORCE) {
      done += 1;
      continue;
    }
    const check = await detect(filing, today).catch(
      (error: Error): Check => ({
        name: filing.name,
        city: filing.city,
        businessCode: filing.businessCode,
        activeParticipants: filing.activeParticipants,
        checkedAt: new Date().toISOString(),
        website: null,
        careersUrl: null,
        systems: [],
        system: null,
        status: "no-website-found",
        waitsOn: null,
        registeredAs: null,
        robots: { outcome: "not-checked", urls: [] },
        candidate: null,
        measurement: null,
        notes: [`detector error: ${describeError(error)}`],
      }),
    );
    checked.set(filing.name, check);
    output.employers = [...checked.values()].sort(
      (left, right) =>
        right.activeParticipants - left.activeParticipants ||
        left.name.localeCompare(right.name),
    );
    save(output);
    done += 1;
    console.log(
      `${String(done).padStart(3)}/${Math.min(LIMIT, queue.length)} ${check.status.padEnd(18)} ${check.system ?? "-"} ${filing.name} ${check.website?.url ?? ""}`,
    );
  }
}

await main();
