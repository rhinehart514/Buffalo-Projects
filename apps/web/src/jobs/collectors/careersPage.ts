// Openings an employer writes on its own website, with no hosted job board.
// JSON-LD JobPosting wins when the page has it. Otherwise code proposes the
// lines that could be a title (careersPageBlocks.ts), Jev says which are open
// jobs (careersPagePick.ts), and every published value quotes the page.

import { z } from "zod";

import type { RawJobPosting, RawJobSource, RawLocation } from "../types";

import {
  type CollectorConfig,
  type CollectorOptions,
  count,
  defineCollector,
  strings,
} from "./adapter";
import {
  bodyOf,
  pageLines,
  statedClosed,
  statedLocation,
  statedPay,
  statedTerms,
  textUnder,
  withoutStandingCalls,
  titleCandidates,
  type CareersPage,
  type PageLine,
  type PageLink,
  type TitleCandidate,
} from "./careersPageBlocks";
import { pickOpenings, withoutEchoes } from "./careersPagePick";
import { candidatesAt, MAX_CANDIDATES } from "./careersPageReader";
import { opportunityKindFromEmployment } from "./employment";
import {
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  employmentTypeFromText,
  workModeFromText,
} from "./http";
import { extractJsonLdJobPostingsWithEvidence } from "./jsonld";
import type { CollectorResult } from "./types";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchTextWithStatus,
} from "@/lib/http/collectionTransport";
import { namesPlaceElsewhere } from "@/places/geography";

const careersPageConfig = {
  pageUrl: z.string(),
  /** Hosts besides the page's own that its posting pages live on. */
  allowedHosts: strings.optional(),
  /** Where a long page writes its job titles, learned from its own markup. */
  titlePlaces: strings.optional(),
  /** Posting pages read per scan. */
  maxDetailPages: count.optional(),
};

type CareersPageCollectorConfig = CollectorConfig<typeof careersPageConfig>;

export const careersPageCollector = defineCollector({
  name: "careers-page",
  config: careersPageConfig,
  collect: collectCareersPageJobsResult,
});

const MAX_REDIRECTS = 4;
const MIN_PAGE_CHARS = 200;

const CAREERS_WORDS =
  /\b(?:careers?|jobs?|employment|positions?|openings?|hiring|join (?:our|the|us))\b/iu;
const LISTED_ELSEWHERE =
  /\b(?:(?:open|current|available) (?:positions|openings|jobs)|job (?:openings|opportunities)|(?:view|see|search) (?:all )?(?:jobs|openings|positions|opportunities)|employment opportunities)\b/iu;
const SAYS_NONE =
  /\bno (?:current |open )?(?:openings|positions|vacancies|job openings)\b|\bnot (?:currently )?hiring\b|\bcheck back\b/iu;

/** A location a page gave as one line of text rather than parts. */
function isLocationText(location: string | RawLocation): location is string {
  return typeof location === "string";
}

/** The place as one line, whether the page gave text or parts. */
function locationText(location: string | RawLocation | null): string | null {
  if (location === null || isLocationText(location)) {
    return location;
  }
  return (
    location.raw ??
    ([location.city, location.region].filter(Boolean).join(", ") || null)
  );
}

/** An empty page whose openings are behind a link is not a page with none. */
function listsElsewhere(page: CareersPage, pageUrl: string): boolean {
  return (
    !page.lines.some((line) => SAYS_NONE.test(line.text)) &&
    page.lines.some((line) =>
      line.links.some(
        (link) =>
          LISTED_ELSEWHERE.test(link.text) && !sameAddress(link.href, pageUrl),
      ),
    )
  );
}

/** A page that hands its listings to a hosted board lists none itself. */
const HOSTED_BOARD =
  /<(?:iframe|script)\b[^>]*\bsrc=["'][^"']*(?:greenhouse\.io|lever\.co|workable\.com|bamboohr\.com|paylocity\.com|paycomonline\.|adp\.com|jazz\.co|jazzhr|applytojob\.com|ultipro\.com|ukg\.|rippling\.com|gusto\.com|breezy\.hr|recruitee\.com|ashbyhq\.com|dayforcehcm\.com|isolvedhire\.com|applicantpro\.com|clearcompany\.com|careerplug\.com)/iu;
const OWN_PAGE_LINK =
  /\b(?:view|details?|description|read more|learn more|more info|job opening|posting)\b/iu;
const DOCUMENT = /\.(?:pdf|docx?|rtf|odt|jpe?g|png)$/iu;

interface Fetched {
  text: string;
  status: number;
  url: string;
  html: boolean;
}

/**
 * Follows redirects one hop at a time, so robots.txt is asked before every
 * one and no hop leaves the allowed hosts.
 */
async function fetchPage(
  url: string,
  hosts: readonly string[],
  options: CollectorOptions,
): Promise<Fetched> {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const response = await fetchTextWithStatus(current, {
      ...options,
      allowedHosts: hosts,
      allowedHostRelation: "exact",
      redirect: "manual",
      headers: {
        Accept: "text/html, application/xhtml+xml",
        ...options.headers,
      },
    });
    if (response.status < 300 || response.status >= 400) {
      const type = response.headers?.get("content-type") ?? "text/html";
      return {
        text: response.text,
        status: response.status,
        url: current,
        html: /html/iu.test(type),
      };
    }
    const next = canonicalUrl(response.headers?.get("location"), current);
    if (!next) {
      throw new CollectorError(
        "Redirect without a usable Location",
        "invalid_response",
        response.status,
      );
    }
    current = next;
  }
  throw new CollectorError("Too many redirects", "invalid_response");
}

/** The page's host with and without "www.", and the configured ones. */
function allowedHosts(config: CareersPageCollectorConfig): string[] {
  const host = new URL(config.pageUrl).hostname;
  const twin = host.startsWith("www.") ? host.slice(4) : `www.${host}`;
  return [...new Set([host, twin, ...(config.allowedHosts ?? [])])];
}

function slug(title: string): string {
  return (
    title
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/gu, "")
      .slice(0, 80) || "opening"
  );
}

/**
 * Postings are told apart by URL, without its fragment, everywhere in the
 * pipeline. A title with no page of its own gets the careers page's address
 * with its id on it.
 */
function onPage(pageUrl: string, id: string): string {
  const url = new URL(pageUrl);
  url.searchParams.set("opening", id);
  return url.toString();
}

function sameAddress(left: string, right: string): boolean {
  const bare = (value: string) =>
    value.split("#")[0]!.replace(/\/$/u, "").replace("://www.", "://");
  return bare(left) === bare(right);
}

interface Opening {
  title: TitleCandidate;
  body: PageLine[];
  /** A link no other title shares: this posting's own page or document. */
  own: string | null;
}

/** Each title's own link: on the title, or a "view details" link under it. */
function openings(
  lines: readonly PageLine[],
  picked: readonly TitleCandidate[],
  doubtful: readonly TitleCandidate[],
  pageUrl: string,
): Opening[] {
  const names = new Set(picked.map((candidate) => slug(candidate.title)));
  const starts = new Set(
    [
      ...picked,
      // A picked title said again is that job's own text.
      ...doubtful.filter((candidate) => !names.has(slug(candidate.title))),
    ].map((candidate) => candidate.line),
  );
  const found = picked.map((title) => {
    const body = bodyOf(lines, title.line, starts);
    const usable = (link: PageLink) =>
      canonicalUrl(link.href) !== null && !sameAddress(link.href, pageUrl);
    const link =
      lines[title.line]!.links.find(usable) ??
      body
        .flatMap((line) => line.links)
        .find((item) => usable(item) && OWN_PAGE_LINK.test(item.text));
    return { title, body, link: link ? canonicalUrl(link.href) : null };
  });
  const uses = new Map<string, number>();
  for (const { link } of found) {
    if (link) {
      uses.set(link, (uses.get(link) ?? 0) + 1);
    }
  }
  return found.map(({ title, body, link }) => ({
    title,
    body,
    own: link && uses.get(link) === 1 ? link : null,
  }));
}

/** "Flight Nurse (RN)" and "Flight Nurse" are one title. */
function sameTitleKey(title: string): string {
  return slug(title.replace(/\((?=[A-Z])[A-Z-]{2,6}\)/gu, ""));
}

/**
 * Many pages list every title at the top and describe each one below. The bare
 * line says nothing the described one doesn't, so it is not a second job.
 */
function withoutIndexLines(found: readonly Opening[]): Opening[] {
  const says = ({ own, body }: Opening) =>
    own !== null || describe(body) !== null || statedPay(body) !== null;
  const described = new Set(
    found.filter(says).map(({ title }) => sameTitleKey(title.title)),
  );
  return found.filter(
    (opening) =>
      says(opening) || !described.has(sameTitleKey(opening.title.title)),
  );
}

/** A posting's own words, when there are enough of them to describe it. */
function describe(body: readonly PageLine[]): string | null {
  const text = body.map((line) => line.text).join("\n");
  return text.length >= 100 ? text : null;
}

interface Detail {
  description: string | null;
  pay: RawJobPosting["pay"];
  location: RawJobPosting["location"];
  postedAt: string | null;
  deadline: string | null;
  closed: boolean;
  terms: string;
}

/**
 * Where a posting's own page names the job. "Nurse" is not the "Nurse
 * Practitioner" in a list of other jobs: the exact title first, then a main
 * heading that holds it, then a line of plain text.
 */
function titleLine(lines: readonly PageLine[], title: string): number {
  const wanted = slug(title);
  const holds = (line: PageLine) => slug(line.text).includes(wanted);
  const tests = [
    (line: PageLine) => line.links.length === 0 && slug(line.text) === wanted,
    (line: PageLine) => line.level > 0 && line.level <= 2 && holds(line),
    (line: PageLine) => slug(line.text) === wanted,
    (line: PageLine) => line.links.length === 0 && holds(line),
  ];
  for (const test of tests) {
    const at = lines.findIndex(test);
    if (at >= 0) {
      return at;
    }
  }
  return -1;
}

/** What a posting's own page states, or null when it isn't about this job. */
function detailOf(
  fetched: Fetched,
  title: string,
  source: RawJobSource,
): Detail | null {
  const structured = extractJsonLdJobPostingsWithEvidence(
    fetched.text,
    fetched.url,
    { source, organizationMismatchAction: "quarantine" },
  ).jobs;
  if (structured.length === 1) {
    const job = structured[0]!;
    return {
      description: job.description ?? null,
      pay: job.pay,
      location: job.location,
      postedAt: job.postedAt ?? null,
      deadline: job.deadline ?? null,
      closed: false,
      terms: job.employmentType?.replace("_", " ") ?? "",
    };
  }
  const { lines } = pageLines(fetched.text, fetched.url);
  const at = titleLine(lines, title);
  if (at < 0) {
    return null;
  }
  const body = textUnder(lines, at);
  return {
    description: describe(body),
    pay: statedPay(body),
    location: statedLocation(title, body),
    postedAt: null,
    deadline: null,
    closed: statedClosed(body),
    terms: statedTerms(title, body),
  };
}

function result(
  jobs: RawJobPosting[],
  status: CollectorResult["status"],
  pagesFetched: number,
  httpStatus: number | null,
  failures: CollectorFailure[] = [],
  notes: string[] = [],
): CollectorResult {
  return {
    jobs,
    status,
    partial: status !== "complete",
    truncated: false,
    httpStatus,
    pagesFetched,
    detailFailures: [],
    goneDetails: [],
    failures,
    evidence: notes.length ? { notes } : {},
  };
}

function failure(
  message: string,
  url: string,
  httpStatus: number | null,
): CollectorFailure {
  return {
    kind: "listing",
    code: "invalid_response",
    message,
    httpStatus,
    url,
    externalId: null,
  };
}

/** Why a fetched page can't be trusted as the careers page, or null. */
function unreadable(
  page: CareersPage,
  asked: string,
  answered: string,
): string | null {
  if (new URL(answered).pathname === "/" && new URL(asked).pathname !== "/") {
    return "The careers page now redirects to the home page";
  }
  const text = page.lines.map((line) => line.text).join(" ");
  if (text.length < MIN_PAGE_CHARS) {
    return "The page holds no readable text";
  }
  return CAREERS_WORDS.test(`${page.title} ${text}`)
    ? null
    : "The page no longer reads like a careers page";
}

export async function collectCareersPageJobsResult(
  config: CareersPageCollectorConfig,
  options: CollectorOptions = {},
): Promise<CollectorResult> {
  const pageUrl = canonicalUrl(config.pageUrl);
  const source = buildSource(
    config,
    `careers-page:${config.pageUrl}`,
    config.pageUrl,
    "Employer careers page",
  );
  const employer = source.organization ?? "";
  let fetched: Fetched;
  let hosts: string[];
  try {
    if (!pageUrl) {
      throw new CollectorError("Careers page URL is unsafe", "invalid_url");
    }
    hosts = allowedHosts(config);
    fetched = await fetchPage(pageUrl, hosts, options);
  } catch (error) {
    return result([], "failed", 0, null, [
      collectorFailure(error, "listing", pageUrl),
    ]);
  }
  const posting = (
    fields: Pick<RawJobPosting, "externalId" | "title" | "url"> &
      Partial<RawJobPosting>,
  ): RawJobPosting => ({
    source,
    employer: source.organization ?? null,
    applicationUrl: fields.url,
    description: null,
    location: null,
    sector: source.sector,
    sourceTier: source.sourceTier,
    opportunityKind:
      config.opportunityKind ??
      opportunityKindFromEmployment(fields.employmentType ?? null),
    ...fields,
  });

  let structured: RawJobPosting[];
  let page: CareersPage;
  try {
    structured = extractJsonLdJobPostingsWithEvidence(
      fetched.text,
      fetched.url,
      { ...config, source, organizationMismatchAction: "quarantine" },
    ).jobs;
    page = pageLines(fetched.text, fetched.url);
  } catch (error) {
    return result([], "failed", 1, fetched.status, [
      collectorFailure(error, "response", pageUrl),
    ]);
  }
  if (structured.length > 0) {
    const jobs = structured.map((job) => {
      if (job.url && !sameAddress(job.url, fetched.url)) {
        return job;
      }
      const url = onPage(fetched.url, job.externalId ?? slug(job.title ?? ""));
      return { ...job, url, applicationUrl: url };
    });
    return result(jobs, "complete", 1, fetched.status);
  }

  const problem = unreadable(page, pageUrl, fetched.url);
  if (problem) {
    return result([], "failed", 1, fetched.status, [
      failure(problem, pageUrl, fetched.status),
    ]);
  }
  const lines = withoutStandingCalls(page.lines, titleCandidates(page.lines));
  const candidates = config.titlePlaces
    ? candidatesAt(page.lines, lines, config.titlePlaces)
    : lines;
  if (
    config.titlePlaces &&
    candidates.length === 0 &&
    !page.lines.some((line) => SAYS_NONE.test(line.text))
  ) {
    return result([], "failed", 1, fetched.status, [
      failure(
        "The page is laid out differently now; its job titles have to be learned again",
        pageUrl,
        fetched.status,
      ),
    ]);
  }
  if (candidates.length > MAX_CANDIDATES) {
    return result([], "failed", 1, fetched.status, [
      failure(
        `${candidates.length} lines could be titles; the page is too large to read`,
        pageUrl,
        fetched.status,
      ),
    ]);
  }
  const judge = options.judge ?? { run: null };
  const { picked, doubtful, pending } = await pickOpenings(
    page.lines,
    candidates,
    employer,
    judge,
  );
  const found = withoutIndexLines(
    openings(
      page.lines,
      withoutEchoes(page.lines, picked),
      doubtful,
      fetched.url,
    ),
  );

  const jobs: RawJobPosting[] = [];
  const ids = new Map<string, number>();
  const notes: string[] = [];
  let outOfScopeCount = 0;
  let pagesFetched = 1;
  let detailsLeft = boundedInteger(config.maxDetailPages, 25, 50);
  for (const { title, body, own } of found) {
    let detail: Detail | null = null;
    if (
      own &&
      detailsLeft > 0 &&
      hosts.includes(new URL(own).hostname) &&
      !DOCUMENT.test(new URL(own).pathname)
    ) {
      detailsLeft -= 1;
      try {
        const answer = await fetchPage(own, hosts, options);
        pagesFetched += 1;
        detail = answer.html ? detailOf(answer, title.title, source) : null;
      } catch (error) {
        // The listing names the job; its own page only adds detail.
        notes.push(
          `No detail for ${title.title}: ${collectorFailure(error, "detail").message}`,
        );
      }
    }
    if (statedClosed(body) || detail?.closed) {
      continue;
    }
    const base = slug(title.title);
    const seen = (ids.get(base) ?? 0) + 1;
    ids.set(base, seen);
    const externalId = seen === 1 ? base : `${base}-${seen}`;
    const employmentType = employmentTypeFromText(
      statedTerms(title.title, body) || detail?.terms,
    );
    const location =
      statedLocation(title.title, body) ?? detail?.location ?? null;
    // A local employer's page can still list a job in Texas or Albany, in the
    // job's place or only in its title.
    if (
      [locationText(location), title.title.split(/\s[–—-]\s/u).at(-1)].some(
        (place) => place && namesPlaceElsewhere(place),
      )
    ) {
      outOfScopeCount += 1;
      continue;
    }
    jobs.push(
      posting({
        externalId,
        title: title.title,
        url: own ?? onPage(fetched.url, externalId),
        description: detail?.description ?? describe(body),
        pay: statedPay(body) ?? detail?.pay ?? undefined,
        location,
        workMode: workModeFromText(title.title),
        employmentType,
        postedAt: detail?.postedAt ?? undefined,
        deadline: detail?.deadline ?? undefined,
      }),
    );
  }

  if (pending > 0) {
    return result(
      jobs,
      "partial",
      pagesFetched,
      fetched.status,
      [
        failure(
          `${pending} of ${candidates.length} lines have no decision yet`,
          pageUrl,
          fetched.status,
        ),
      ],
      notes,
    );
  }
  if (jobs.length === 0 && HOSTED_BOARD.test(fetched.text)) {
    return result([], "failed", pagesFetched, fetched.status, [
      failure(
        "The page lists no jobs itself and embeds a hosted job board",
        pageUrl,
        fetched.status,
      ),
    ]);
  }
  if (jobs.length === 0 && listsElsewhere(page, fetched.url)) {
    return result([], "failed", pagesFetched, fetched.status, [
      failure(
        "The page lists no jobs itself and links to its openings elsewhere",
        pageUrl,
        fetched.status,
      ),
    ]);
  }
  const read = result(
    jobs,
    "complete",
    pagesFetched,
    fetched.status,
    [],
    notes,
  );
  return { ...read, evidence: { ...read.evidence, outOfScopeCount } };
}
