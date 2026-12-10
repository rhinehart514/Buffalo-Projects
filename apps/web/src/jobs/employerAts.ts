import { z } from "zod";

import type { JobAdapter } from "./collectorTypes";
import { WNY_PLACES } from "./geography";
import type { Sector } from "./schema";

import { decodeHtmlEntities } from "@/lib/htmlEntities";

/**
 * Reading an employer's careers page for the hiring system behind it, so a
 * filed employer we do not read yet can become a reviewed Job Source.
 *
 * Everything here is pure: `scripts/detect-employer-ats.ts` does the polite,
 * robots-checked fetching and hands these functions the pages it read. A
 * detection is a candidate for a person to review, never a registration.
 */

/** Hiring systems we can name from a URL or a page's markup. */
export const HIRING_SYSTEMS = [
  "workday",
  "icims",
  "greenhouse",
  "lever",
  "oracle",
  "ukg",
  "paylocity",
  "adp",
  "successfactors",
  "taleo",
  "isolved",
  "bamboohr",
  "phenom",
  "peopleadmin",
  "pinpoint",
  "smartrecruiters",
  "jobvite",
  "jazzhr",
  "paycom",
  "paycor",
  "dayforce",
  "ashby",
  "workable",
  "breezy",
  "applicantpro",
  "careerplug",
  "brassring",
  "cornerstone",
  "neogov",
  "schoolspring",
  "frontline",
  "civicplus",
  "mycivilservice",
  "recruitfront",
  "healthcaresource",
  "hirebridge",
  "clearcompany",
  "hrmdirect",
  "talentreef",
  "rippling",
  "teamtailor",
  "zoho",
  "jsonld",
  "wordpress",
  "plain-html",
] as const;
export type HiringSystem = (typeof HIRING_SYSTEMS)[number];

/** Adapters other work is building; a system that needs one waits on it. */
export const PENDING_ADAPTERS: Partial<Record<HiringSystem, string>> = {
  oracle: "oracle",
  adp: "adp",
  isolved: "isolved",
  schoolspring: "schoolspring",
  civicplus: "civicplus",
  mycivilservice: "mycivilservice",
};

export interface HiringSystemMatch {
  system: HiringSystem;
  /** The URL that named the system, or the page whose markup did. */
  url: string;
  /** How the system was named: its URL, or a marker in the page's markup. */
  evidence: "url" | "markup";
}

interface UrlRule {
  system: HiringSystem;
  host: RegExp;
  path?: RegExp;
}

const URL_RULES: readonly UrlRule[] = [
  { system: "workday", host: /\.myworkdayjobs\.com$/u },
  { system: "workday", host: /\.myworkdaysite\.com$/u },
  { system: "icims", host: /\.icims\.com$/u },
  { system: "greenhouse", host: /^(?:boards|job-boards)\.greenhouse\.io$/u },
  { system: "greenhouse", host: /^boards-api\.greenhouse\.io$/u },
  { system: "lever", host: /^jobs\.lever\.co$/u },
  {
    system: "oracle",
    host: /\.oraclecloud\.com$/u,
    path: /\/hcmUI\/CandidateExperience\//iu,
  },
  { system: "taleo", host: /\.taleo\.net$/u },
  { system: "ukg", host: /^recruiting\d*\.ultipro\.com$/u },
  { system: "ukg", host: /\.ukg\.net$/u },
  { system: "paylocity", host: /^recruiting\.paylocity\.com$/u },
  { system: "adp", host: /^workforcenow\.adp\.com$/u },
  { system: "adp", host: /^recruiting\.adp\.com$/u },
  { system: "adp", host: /^myjobs\.adp\.com$/u },
  { system: "successfactors", host: /\.successfactors\.(?:com|eu)$/u },
  { system: "successfactors", host: /^jobs\.sap\.com$/u },
  { system: "isolved", host: /\.isolvedhire\.com$/u },
  { system: "bamboohr", host: /\.bamboohr\.com$/u },
  { system: "peopleadmin", host: /\.peopleadmin\.com$/u },
  { system: "pinpoint", host: /\.pinpointhq\.com$/u },
  { system: "smartrecruiters", host: /(?:^|\.)smartrecruiters\.com$/u },
  { system: "jobvite", host: /(?:^|\.)jobvite\.com$/u },
  { system: "jazzhr", host: /\.applytojob\.com$/u },
  { system: "paycom", host: /(?:^|\.)paycomonline\.net$/u },
  { system: "paycor", host: /(?:^|\.)recruitingbypaycor\.com$/u },
  { system: "dayforce", host: /(?:^|\.)dayforcehcm\.com$/u },
  { system: "ashby", host: /^jobs\.ashbyhq\.com$/u },
  { system: "workable", host: /^apply\.workable\.com$/u },
  { system: "breezy", host: /\.breezy\.hr$/u },
  { system: "applicantpro", host: /\.applicantpro\.com$/u },
  { system: "careerplug", host: /\.careerplug\.com$/u },
  { system: "brassring", host: /(?:^|\.)brassring\.com$/u },
  { system: "cornerstone", host: /\.csod\.com$/u },
  { system: "neogov", host: /(?:^|\.)governmentjobs\.com$/u },
  { system: "schoolspring", host: /(?:^|\.)schoolspring\.com$/u },
  { system: "frontline", host: /(?:^|\.)applitrack\.com$/u },
  { system: "mycivilservice", host: /(?:^|\.)mycivilservice\.com$/u },
  { system: "recruitfront", host: /\.recruitfront\.com$/u },
  { system: "healthcaresource", host: /\.healthcaresource\.com$/u },
  { system: "hirebridge", host: /(?:^|\.)hirebridge\.com$/u },
  { system: "clearcompany", host: /\.clearcompany\.com$/u },
  { system: "hrmdirect", host: /\.hrmdirect\.com$/u },
  { system: "talentreef", host: /(?:^|\.)talentreef\.com$/u },
  { system: "rippling", host: /^ats\.rippling\.com$/u },
  { system: "teamtailor", host: /\.teamtailor\.com$/u },
  { system: "zoho", host: /\.zohorecruit\.com$/u },
];

/** Markup that names a system whose pages sit on the employer's own domain. */
const MARKUP_RULES: ReadonlyArray<{ system: HiringSystem; marker: RegExp }> = [
  { system: "phenom", marker: /cdn\.phenompeople\.com|phenompeople/iu },
  { system: "successfactors", marker: /rmkcdn\.successfactors\.com/iu },
  { system: "icims", marker: /icims\.com\/(?:jobs|js)|iCIMS_/u },
  { system: "civicplus", marker: /civicplus|CivicEngage/iu },
  { system: "workday", marker: /myworkdayjobs\.com/iu },
];

const JOB_POSTING_JSON_LD = /"@type"\s*:\s*"JobPosting"/u;

export function hiringSystemFromUrl(url: string): HiringSystem | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  return (
    URL_RULES.find(
      (rule) =>
        rule.host.test(host) && (!rule.path || rule.path.test(parsed.pathname)),
    )?.system ?? null
  );
}

const ATTRIBUTE_URL =
  /\b(?:href|src|action|data-src|data-url)\s*=\s*["']([^"'<>\s]+)["']/giu;
const BARE_URL = /https?:\/\/[^\s"'<>()\\]+/giu;

/** Entities decoded and JSON's escaped slash ("\\/") undone. */
function decodeUrlText(value: string): string {
  return decodeHtmlEntities(value).replace(/\\\//gu, "/");
}

/** Every absolute URL a page links, embeds or names, in page order. */
export function urlsInPage(html: string, pageUrl: string): string[] {
  const found = new Set<string>();
  const add = (raw: string) => {
    const value = decodeUrlText(raw.trim());
    if (/^(?:mailto|tel|javascript|data):/iu.test(value) || value === "#") {
      return;
    }
    try {
      const url = new URL(value, pageUrl);
      if (url.protocol === "http:" || url.protocol === "https:") {
        url.hash = "";
        found.add(url.toString());
      }
    } catch {
      // Not a URL.
    }
  };
  for (const match of html.matchAll(ATTRIBUTE_URL)) {
    add(match[1]!);
  }
  for (const match of decodeUrlText(html).matchAll(BARE_URL)) {
    add(match[0].replace(/[.,;]+$/u, ""));
  }
  return [...found];
}

/** The hiring systems a page names, URL evidence first. */
export function hiringSystemsInPage(
  html: string,
  pageUrl: string,
): HiringSystemMatch[] {
  const matches: HiringSystemMatch[] = [];
  const seen = new Set<string>();
  const ownSystem = hiringSystemFromUrl(pageUrl);
  if (ownSystem) {
    matches.push({ system: ownSystem, url: pageUrl, evidence: "url" });
    seen.add(ownSystem);
  }
  for (const url of urlsInPage(html, pageUrl)) {
    const system = hiringSystemFromUrl(url);
    if (system && !seen.has(`${system} ${url}`)) {
      seen.add(`${system} ${url}`);
      seen.add(system);
      matches.push({ system, url, evidence: "url" });
    }
  }
  for (const { system, marker } of MARKUP_RULES) {
    if (!seen.has(system) && marker.test(html)) {
      seen.add(system);
      matches.push({ system, url: pageUrl, evidence: "markup" });
    }
  }
  if (!seen.has("jsonld") && JOB_POSTING_JSON_LD.test(html)) {
    matches.push({ system: "jsonld", url: pageUrl, evidence: "markup" });
  }
  return matches;
}

interface PageLink {
  url: string;
  text: string;
}

const ANCHOR = /<a\b([^>]*)>([\s\S]*?)<\/a>/giu;
const HREF = /\bhref\s*=\s*["']([^"'<>]+)["']/iu;

export function linksInPage(html: string, pageUrl: string): PageLink[] {
  const links: PageLink[] = [];
  for (const match of html.matchAll(ANCHOR)) {
    const href = HREF.exec(match[1]!)?.[1];
    if (!href) {
      continue;
    }
    try {
      const url = new URL(decodeUrlText(href.trim()), pageUrl);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        continue;
      }
      url.hash = "";
      const text = match[2]!
        .replace(/<[^>]+>/gu, " ")
        .replace(/&nbsp;|&#160;/gu, " ")
        .replace(/&amp;/gu, "&")
        .replace(/\s+/gu, " ")
        .trim();
      const label = /\b(?:aria-label|title)\s*=\s*["']([^"']+)["']/iu.exec(
        match[1]!,
      )?.[1];
      links.push({ url: url.toString(), text: text || label || "" });
    } catch {
      // Not a URL.
    }
  }
  return links;
}

const CAREERS_TEXT =
  /\b(?:careers?|jobs?|employment|join (?:our|the) team|work (?:with|for) us|opportunities|hiring|job openings|open positions)\b/iu;
const CAREERS_PATH =
  /\/(?:careers?|jobs?|employment|join-?(?:our-?)?team|work-?(?:with|for)-?us|opportunities|job-openings)(?:[/.?-]|$)/iu;
const OPENINGS_TEXT =
  /\b(?:search (?:all )?(?:jobs|openings|positions|careers)|view (?:all )?(?:jobs|openings|positions|opportunities)|current (?:openings|opportunities|positions|job)|job (?:openings|search|board|listings|opportunities)|open positions|see (?:all )?(?:jobs|openings)|apply(?: now| online| here)?|explore (?:jobs|careers|opportunities)|find (?:a )?(?:job|your))\b/iu;
const NOT_CAREERS =
  /\b(?:job seekers?|jobs? report|press|news|blog|patients?|physician|donate|steve jobs|job aid)\b/iu;

/**
 * Links that lead toward the employer's openings, best first: links to a
 * known hiring system, then careers links on the employer's own site.
 */
export function careersLinks(
  html: string,
  pageUrl: string,
  stage: "home" | "careers",
): string[] {
  const pageHost = new URL(pageUrl).hostname.replace(/^www\./u, "");
  const scored = new Map<string, number>();
  for (const link of linksInPage(html, pageUrl)) {
    if (link.url === pageUrl) {
      continue;
    }
    let score = 0;
    const host = new URL(link.url).hostname.replace(/^www\./u, "");
    const sameSite =
      host === pageHost ||
      host.endsWith(`.${pageHost}`) ||
      pageHost.endsWith(`.${host}`);
    if (hiringSystemFromUrl(link.url)) {
      score += 10;
    }
    if (CAREERS_TEXT.test(link.text)) {
      score += stage === "home" ? 4 : 1;
    }
    if (CAREERS_PATH.test(new URL(link.url).pathname)) {
      score += 3;
    }
    if (/^careers?\.|^jobs\./u.test(host)) {
      score += 3;
    }
    if (stage === "careers" && OPENINGS_TEXT.test(link.text)) {
      score += 4;
    }
    if (NOT_CAREERS.test(link.text)) {
      score -= 4;
    }
    if (/^careers?$|^jobs$|^join our team$|^work with us$/iu.test(link.text)) {
      score += 2;
    }
    if (
      /(?:services?|support|programs?|vocational|supported)[-/]/iu.test(
        new URL(link.url).pathname,
      )
    ) {
      score -= 3;
    }
    if (
      !sameSite &&
      !hiringSystemFromUrl(link.url) &&
      !/^careers?\.|^jobs\./u.test(host)
    ) {
      score -= 5;
    }
    if (score > 2) {
      scored.set(link.url, Math.max(score, scored.get(link.url) ?? 0));
    }
  }
  return [...scored.entries()]
    .sort((left, right) => right[1] - left[1])
    .map(([url]) => url);
}

/** Hosts that describe employers without being one. */
const DIRECTORY_HOSTS =
  /(?:^|\.)(?:wikipedia\.org|wikidata\.org|linkedin\.com|facebook\.com|instagram\.com|twitter\.com|x\.com|youtube\.com|tiktok\.com|indeed\.com|glassdoor\.com|ziprecruiter\.com|simplyhired\.com|monster\.com|careerbuilder\.com|zippia\.com|salary\.com|comparably\.com|mapquest\.com|yelp\.com|yellowpages\.com|bbb\.org|chamberofcommerce\.com|bloomberg\.com|dnb\.com|zoominfo\.com|opencorporates\.com|buzzfile\.com|manta\.com|crunchbase\.com|rocketreach\.co|signalhire\.com|apollo\.io|cbinsights\.com|pitchbook\.com|govtribe\.com|causeiq\.com|guidestar\.org|candid\.org|propublica\.org|charitynavigator\.org|sec\.gov|google\.com|apple\.com|bing\.com|duckduckgo\.com|reddit\.com|nytimes\.com|buffalonews\.com|bizjournals\.com|wgrz\.com|wkbw\.com|wivb\.com|spectrumlocalnews\.com|usnews\.com|healthgrades\.com|webmd\.com|vitals\.com|niche\.com|greatschools\.org|amazon\.com|tripadvisor\.com|opentable\.com|nursinghomes?\.?\w*\.com|medicare\.gov|cms\.gov|npiregistry\.cms\.hhs\.gov|npino\.com|npidb\.org|hipaaspace\.com|bizapedia\.com|corporationwiki\.com|nyc\.gov|ny\.gov|dos\.ny\.gov|data\.ny\.gov|craigslist\.org|angi\.com|homeadvisor\.com|houzz\.com|thumbtack\.com|nextdoor\.com|foursquare\.com|waze\.com|allbiz\.com|cylex\.us\.com|showmelocal\.com|merchantcircle\.com|superpages\.com|citysearch\.com|local\.com|hotfrog\.com|birdeye\.com|dandb\.com|owler\.com|leadiq\.com|lusha\.com|contactout\.com|datanyze\.com|theorg\.com|golden\.com|kununu\.com|levels\.fyi|payscale\.com|careeronestop\.org|jooble\.org|talent\.com|lensa\.com|jobilize\.com|learn4good\.com|recruit\.net|jobtarget\.com|getwork\.com|ladders\.com|dice\.com|builtin\.com|wellfound\.com|handshake\.com|mapcarta\.com|mapquestapi\.com|zillow\.com|realtor\.com|loopnet\.com|wnypapers\.com|niagara-gazette\.com|lockportjournal\.com|post-journal\.com|oleantimesherald\.com|thebatavian\.com|thedailynewsonline\.com|observertoday\.com|investing\.com|marketscreener\.com|macrotrends\.net|stockanalysis\.com|finance\.yahoo\.com|wsj\.com|forbes\.com|reuters\.com|prnewswire\.com|businesswire\.com|globenewswire\.com)$/iu;

export function isDirectoryHost(host: string): boolean {
  return DIRECTORY_HOSTS.test(host.toLowerCase());
}

const NAME_STOP_WORDS = new Set([
  "the",
  "of",
  "and",
  "inc",
  "llc",
  "corp",
  "co",
  "company",
  "corporation",
  "incorporated",
  "group",
  "services",
  "service",
  "holdings",
  "western",
  "new",
  "york",
  "ny",
  "wny",
  "america",
  "american",
  "usa",
  "us",
  "na",
  "for",
  "a",
  "at",
  "dba",
  "llp",
  "pllc",
  "pc",
  "ltd",
  "lp",
]);

/** The distinctive words of a filed name, for matching it to a domain. */
export function nameTokens(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/&/gu, " and ")
    .replace(/[^a-z0-9\s]/gu, " ")
    .split(/\s+/u)
    .filter((token) => token.length >= 3 && !NAME_STOP_WORDS.has(token));
}

/**
 * How well a host names the employer: the share of the name's distinctive
 * words, or their initials, that appear in the host's registrable label.
 */
export function hostNameScore(host: string, name: string): number {
  const labels = host
    .toLowerCase()
    .replace(/^www\d?\./u, "")
    .split(".");
  const label = labels.length > 2 ? labels.slice(-3, -1).join("") : labels[0]!;
  const tokens = nameTokens(name);
  if (tokens.length === 0) {
    return 0;
  }
  const hits = tokens.filter((token) => label.includes(token)).length;
  const initials = name
    .toLowerCase()
    .replace(/[^a-z\s]/gu, " ")
    .split(/\s+/u)
    .filter(
      (word) => word && !["the", "of", "and", "inc", "llc"].includes(word),
    )
    .map((word) => word[0])
    .join("");
  const initialHit = initials.length >= 3 && label.startsWith(initials) ? 1 : 0;
  return Math.max(hits / tokens.length, initialHit * 0.75);
}

/** Result URLs from DuckDuckGo's HTML results page, in rank order. */
export function searchResultUrls(html: string): string[] {
  const urls: string[] = [];
  for (const match of html.matchAll(
    /class="result__a"[^>]*href="([^"]+)"|href="([^"]+)"[^>]*class="result__a"/gu,
  )) {
    const href = decodeUrlText(match[1] ?? match[2]!);
    try {
      const url = new URL(href, "https://duckduckgo.com");
      const target = url.searchParams.get("uddg");
      const resolved =
        target ??
        (url.hostname.endsWith("duckduckgo.com") ? null : url.toString());
      if (resolved && !urls.includes(resolved)) {
        urls.push(resolved);
      }
    } catch {
      // Not a URL.
    }
  }
  return urls;
}

/** True when a search results page is DuckDuckGo's bot challenge. */
export function isSearchChallenge(html: string): boolean {
  return /anomaly-modal|challenge-form|Unfortunately, bots use DuckDuckGo/iu.test(
    html,
  );
}

/**
 * The employer's own website among search results: the best-named
 * non-directory, non-hiring-system host.
 */
export function websiteFromResults(
  urls: readonly string[],
  name: string,
): { url: string; score: number } | null {
  let best: { url: string; score: number } | null = null;
  urls.forEach((value, rank) => {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      return;
    }
    if (isDirectoryHost(url.hostname) || hiringSystemFromUrl(value)) {
      return;
    }
    const score = hostNameScore(url.hostname, name) - rank * 0.02;
    if (score >= 0.5 && (!best || score > best.score)) {
      best = { url: `${url.protocol}//${url.hostname}/`, score };
    }
  });
  return best;
}

/** A Workday URL's host, tenant and board. */
export function workdayBoard(
  url: string,
): { host: string; tenant: string; board: string } | null {
  const parsed = new URL(url);
  const match = /^([a-z0-9-]+)\.(wd\d+)\.myworkday(?:jobs|site)\.com$/iu.exec(
    parsed.hostname,
  );
  if (!match) {
    return null;
  }
  const parts = parsed.pathname.split("/").filter(Boolean);
  if (parts[0] === "wday" && parts[1] === "cxs") {
    return parts[3]
      ? {
          host: `https://${parsed.hostname}`,
          tenant: parts[2]!,
          board: parts[3],
        }
      : null;
  }
  if (parts[0] === "recruiting" && parts[2]) {
    // myworkdaysite.com/recruiting/{tenant}/{board}
    return {
      host: `https://${parsed.hostname}`,
      tenant: parts[1]!,
      board: parts[2],
    };
  }
  const rest = /^[a-z]{2}(?:-[A-Z]{2})?$/u.test(parts[0] ?? "")
    ? parts.slice(1)
    : parts;
  const board = rest[0];
  if (!board || ["job", "details", "login", "apply"].includes(board)) {
    return null;
  }
  return { host: `https://${parsed.hostname}`, tenant: match[1]!, board };
}

/**
 * The collector fields a candidate sets: the union of what the adapters it
 * builds configs for read, in `sourceDefinitions.json`'s shape.
 */
export const CollectorFieldsSchema = z.object({
  adapter: z.string(),
  opportunityKind: z.string().optional(),
  host: z.string().optional(),
  tenant: z.string().optional(),
  board: z.string().optional(),
  searchText: z.string().optional(),
  appliedFacets: z.record(z.string(), z.array(z.string())).optional(),
  apiBaseUrl: z.string().optional(),
  boardToken: z.string().optional(),
  companySlug: z.string().optional(),
  portalUrl: z.string().optional(),
  boardUrl: z.string().optional(),
  siteUrl: z.string().optional(),
  locale: z.string().optional(),
  postType: z.string().optional(),
  pageSize: z.number().optional(),
  maxPages: z.number().optional(),
  maxJobs: z.number().optional(),
  includeDetails: z.boolean().optional(),
});
export type CollectorFields = z.infer<typeof CollectorFieldsSchema>;

export interface CandidateCollector {
  adapter: JobAdapter;
  collector: CollectorFields;
  /** What identifies the board across sources, to spot one already read. */
  boardKey: string;
  platform: string;
}

/**
 * The collector config a matched system URL implies, in the shape
 * `sourceDefinitions.json` stores, when an existing adapter reads that system
 * and the URL carries everything the adapter needs.
 */
export function candidateCollector(
  match: HiringSystemMatch,
): CandidateCollector | null {
  const url = new URL(match.url);
  const host = url.hostname.toLowerCase();
  const parts = url.pathname.split("/").filter(Boolean);
  switch (match.system) {
    case "workday": {
      const board = match.evidence === "url" ? workdayBoard(match.url) : null;
      return board
        ? {
            adapter: "workday-cxs",
            collector: {
              adapter: "workday-cxs",
              opportunityKind: "job",
              ...board,
              searchText: "",
              pageSize: 20,
              maxPages: 50,
              maxJobs: 1000,
              includeDetails: true,
            },
            boardKey: `workday:${board.tenant}:${board.board}`.toLowerCase(),
            platform: `Workday (${board.tenant} tenant, ${board.board} board)`,
          }
        : null;
    }
    case "greenhouse": {
      const token =
        url.searchParams.get("for") ??
        (parts[0] === "embed" || parts[0] === "v1"
          ? parts[parts[0] === "v1" ? 2 : 1]
          : parts[0]);
      return token && !["embed", "job_board"].includes(token)
        ? {
            adapter: "greenhouse-board-api",
            collector: {
              adapter: "greenhouse-board-api",
              opportunityKind: "job",
              apiBaseUrl: "https://boards-api.greenhouse.io/v1/boards",
              boardToken: token,
              maxJobs: 1000,
              includeDetails: false,
            },
            boardKey: `greenhouse:${token}`.toLowerCase(),
            platform: `Greenhouse (${token} board API)`,
          }
        : null;
    }
    case "lever": {
      const slug = parts[0];
      return slug
        ? {
            adapter: "lever-postings-api",
            collector: {
              adapter: "lever-postings-api",
              opportunityKind: "job",
              apiBaseUrl: "https://api.lever.co/v0/postings",
              companySlug: slug,
              pageSize: 100,
              maxPages: 50,
              maxJobs: 1000,
              includeDetails: true,
            },
            boardKey: `lever:${slug}`.toLowerCase(),
            platform: `Lever (${slug} postings API)`,
          }
        : null;
    }
    case "icims": {
      if (!/^careers-[a-z0-9-]+\.icims\.com$/u.test(host)) {
        return null;
      }
      return {
        adapter: "icims-portal",
        collector: {
          adapter: "icims-portal",
          opportunityKind: "job",
          portalUrl: `https://${host}`,
          maxJobs: 1000,
        },
        boardKey: `icims:${host}`,
        platform: `iCIMS (${host} portal sitemap)`,
      };
    }
    case "paylocity": {
      const index = parts.findIndex((part) => part.toLowerCase() === "all");
      const guid = parts[index + 1];
      if (index < 0 || !guid || !/^[0-9a-f-]{36}$/iu.test(guid)) {
        return null;
      }
      const boardUrl = `https://recruiting.paylocity.com/recruiting/jobs/All/${guid}${parts[index + 2] ? `/${parts[index + 2]}` : ""}`;
      return {
        adapter: "paylocity-board",
        collector: {
          adapter: "paylocity-board",
          opportunityKind: "job",
          boardUrl,
          maxJobs: 1000,
          includeDetails: true,
        },
        boardKey: `paylocity:${guid}`.toLowerCase(),
        platform: "Paylocity (public recruiting board)",
      };
    }
    case "ukg": {
      const index = parts.findIndex(
        (part) => part.toLowerCase() === "jobboard",
      );
      const tenant = parts[index - 1];
      const board = parts[index + 1];
      if (
        index < 1 ||
        !tenant ||
        !board ||
        !/^recruiting\d*\.ultipro\.com$/u.test(host)
      ) {
        return null;
      }
      return {
        adapter: "ukg-pro-recruiting",
        collector: {
          adapter: "ukg-pro-recruiting",
          opportunityKind: "job",
          boardUrl: `https://${host}/${tenant}/JobBoard/${board}`,
          pageSize: 50,
          maxJobs: 1000,
          includeDetails: true,
        },
        boardKey: `ukg:${tenant}:${board}`.toLowerCase(),
        platform: `UKG Pro Recruiting (${tenant} job board)`,
      };
    }
    case "successfactors": {
      // The RSS adapter reads SuccessFactors Recruiting Marketing career
      // sites, which run on the employer's own host.
      if (match.evidence !== "markup") {
        return null;
      }
      return {
        adapter: "successfactors-rss",
        collector: {
          adapter: "successfactors-rss",
          opportunityKind: "job",
          siteUrl: `https://${host}`,
          locale: "en_US",
          maxJobs: 1000,
        },
        boardKey: `successfactors:${host}`,
        platform: `SuccessFactors Recruiting Marketing (${host})`,
      };
    }
    case "peopleadmin": {
      return {
        adapter: "peopleadmin-atom",
        collector: {
          adapter: "peopleadmin-atom",
          opportunityKind: "job",
          siteUrl: `https://${host}`,
          includeDetails: true,
          maxJobs: 1000,
        },
        boardKey: `peopleadmin:${host}`,
        platform: `PeopleAdmin (${host} Atom feed)`,
      };
    }
    case "pinpoint": {
      return {
        adapter: "pinpoint-postings-json",
        collector: {
          adapter: "pinpoint-postings-json",
          opportunityKind: "job",
          siteUrl: `https://${host}`,
          maxJobs: 1000,
        },
        boardKey: `pinpoint:${host}`,
        platform: `Pinpoint (${host} postings JSON)`,
      };
    }
    case "wordpress": {
      const match_ = /^(.*\/wp-json\/wp\/v2)\/([^/?#]+)$/u.exec(match.url);
      if (!match_) {
        return null;
      }
      return {
        adapter: "wordpress-rest",
        collector: {
          adapter: "wordpress-rest",
          opportunityKind: "job",
          apiBaseUrl: match_[1]!,
          postType: decodeURIComponent(match_[2]!),
          pageSize: 100,
          maxPages: 50,
          maxJobs: 1000,
          includeDetails: true,
        },
        boardKey: `wordpress:${match_[1]!}/${match_[2]!}`.toLowerCase(),
        platform: `WordPress REST (${decodeURIComponent(match_[2]!)} post type)`,
      };
    }
    default:
      return null;
  }
}

const RegisteredDefinitionsSchema = z.array(
  z.object({
    source: z.object({ sourceId: z.string() }),
    collector: CollectorFieldsSchema.nullish().catch(null),
  }),
);

function boardKeyOf(collector: CollectorFields): string | null {
  const hostOf = (url: string | undefined) =>
    url ? new URL(url).hostname : "";
  switch (collector.adapter) {
    case "workday-cxs":
      return `workday:${collector.tenant ?? ""}:${collector.board ?? ""}`;
    case "greenhouse-board-api":
      return `greenhouse:${collector.boardToken ?? ""}`;
    case "lever-postings-api":
      return `lever:${collector.companySlug ?? ""}`;
    case "icims-portal":
      return `icims:${hostOf(collector.portalUrl)}`;
    case "paylocity-board":
      return `paylocity:${/All\/([0-9a-f-]{36})/iu.exec(collector.boardUrl ?? "")?.[1] ?? ""}`;
    case "ukg-pro-recruiting": {
      const parts = collector.boardUrl
        ? new URL(collector.boardUrl).pathname.split("/").filter(Boolean)
        : [];
      return `ukg:${parts[0] ?? ""}:${parts[2] ?? ""}`;
    }
    case "successfactors-rss":
      return `successfactors:${hostOf(collector.siteUrl)}`;
    case "peopleadmin-atom":
      return `peopleadmin:${hostOf(collector.siteUrl)}`;
    case "pinpoint-postings-json":
      return `pinpoint:${hostOf(collector.siteUrl)}`;
    case "wordpress-rest":
      return `wordpress:${collector.apiBaseUrl ?? ""}/${collector.postType ?? ""}`;
    default:
      return null;
  }
}

/**
 * The keys that identify boards already registered as Job Sources, read from
 * `sourceDefinitions.json`, so a detected board is not added twice.
 */
export function registeredBoardKeys(
  definitions: readonly object[],
): Map<string, string> {
  const keys = new Map<string, string>();
  for (const { source, collector } of RegisteredDefinitionsSchema.parse(
    definitions,
  )) {
    const key = collector ? boardKeyOf(collector) : null;
    if (key) {
      keys.set(key.toLowerCase(), source.sourceId);
    }
  }
  return keys;
}

/** The sector a filer's own NAICS code places it in, when it says plainly. */
export function sectorForBusinessCode(code: string | null): Sector | null {
  if (!code) {
    return null;
  }
  const two = code.slice(0, 2);
  const three = code.slice(0, 3);
  if (two === "62") {
    return "healthcare";
  }
  if (two === "61") {
    return "education";
  }
  if (two === "92") {
    return "public_service";
  }
  if (two === "52") {
    return "finance_insurance";
  }
  if (["31", "32", "33"].includes(two)) {
    return "manufacturing";
  }
  if (two === "23") {
    return "construction_trades";
  }
  if (["44", "45", "72"].includes(two)) {
    return "retail_hospitality_food";
  }
  if (two === "22") {
    return "energy_utilities";
  }
  if (["48", "49", "42"].includes(two)) {
    return "logistics_transportation";
  }
  if (two === "71") {
    return "arts_culture";
  }
  if (three === "813") {
    return "nonprofit_community";
  }
  if (["511", "513", "518", "519"].includes(three) || code.startsWith("5415")) {
    return "technology";
  }
  if (["512", "515", "516", "517"].includes(three)) {
    return "media";
  }
  if (["53", "54", "55", "56", "81"].includes(two)) {
    return "professional_services";
  }
  return null;
}

export function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/gu, " and ")
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "");
}

/** A filed name in the case people write it: "MOOG" reads "Moog". */
export function displayName(filedName: string): string {
  return filedName
    .toLowerCase()
    .replace(/\b([a-z])/gu, (letter) => letter.toUpperCase())
    .replace(/\b(Of|And|The|For|At|In)\b/gu, (word, _w, offset: number) =>
      offset === 0 ? word : word.toLowerCase(),
    )
    .replace(/\b(Wny|Ny|Usa|Us|Llc|Inc)\b/gu, (word) => word.toUpperCase());
}

/**
 * A filing sponsored by a union committee or a benefits vehicle rather than
 * by the employer that hires: no careers page belongs to it.
 */
export function isPlanVehicle(filedName: string): boolean {
  return /\b(?:COMMITTEE OF ADJUSTMENT|GENERAL COMMITTEE|SEC(?:TION)?\.? 125|WELFARE FUND|BENEFITS? FUND|BENEFIT PLAN|LOCAL \d+|JOINT BOARD)\b/iu.test(
    filedName,
  );
}

/** True when a board URL's host or path carries the employer's name. */
export function urlNamesEmployer(url: string, name: string): boolean {
  const parsed = new URL(url);
  const text = `${parsed.hostname}${parsed.pathname}${parsed.search}`
    .toLowerCase()
    .replace(/[^a-z0-9]/gu, "");
  const tokens = nameTokens(name);
  return tokens.length > 0 && tokens.some((token) => text.includes(token));
}

/**
 * Domains an employer's own site plausibly sits on, most likely first:
 * its distinctive words joined, then the first two, then the first alone,
 * on .com and .org (.org first for health, education and nonprofits).
 */
export function domainGuesses(
  filedName: string,
  businessCode: string | null,
): string[] {
  const dba = /\bD\/?B\/?A\b\s+(.+)$/iu.exec(filedName)?.[1];
  const name = (dba ?? filedName).replace(/\([^)]*\)/gu, " ");
  const words = name
    .toLowerCase()
    .replace(/&/gu, " and ")
    .replace(/[^a-z0-9\s-]/gu, " ")
    .split(/\s+/u)
    .filter(Boolean);
  const legal = new Set([
    "inc",
    "llc",
    "corp",
    "co",
    "company",
    "corporation",
    "incorporated",
    "ltd",
    "lp",
    "llp",
    "pllc",
    "pc",
    "the",
  ]);
  const kept = words.filter((word) => !legal.has(word));
  const tokens = nameTokens(name);
  const labels = new Set<string>();
  const add = (label: string) => {
    const clean = label.replace(/[^a-z0-9-]/gu, "").replace(/^-+|-+$/gu, "");
    if (clean.length >= 3 && clean.length <= 40) {
      labels.add(clean);
    }
  };
  add(kept.join("").replace(/-/gu, ""));
  add(tokens.join(""));
  add(tokens.slice(0, 2).join(""));
  add(kept.slice(0, 2).join("-"));
  add(tokens[0] ?? "");
  if (words.includes("inc")) {
    add(`${tokens.slice(0, 2).join("")}inc`);
    add(`${tokens[0] ?? ""}-inc`);
  }
  const nonprofit = /^(?:62|61|813|624)/u.test(businessCode ?? "");
  const tlds = nonprofit ? ["org", "com"] : ["com", "org"];
  return [...labels]
    .flatMap((label) => tlds.map((tld) => `${label}.${tld}`))
    .slice(0, 10);
}

function pageText(html: string): string {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/giu, " ")
    .replace(/<style\b[\s\S]*?<\/style>/giu, " ")
    .replace(/<[^>]+>/gu, " ")
    .replace(/&nbsp;|&#160;/gu, " ")
    .replace(/&amp;/gu, "&")
    .replace(/\s+/gu, " ");
}

/**
 * True when a fetched home page is plausibly this employer's, guarding a
 * guessed domain against a namesake elsewhere: every distinctive word of a
 * two-word-or-longer name appears in the page, or most of them do and the
 * page names the filing's city or a WNY place.
 */
export function pageIsEmployerSite(
  html: string,
  filedName: string,
  city: string,
): boolean {
  const text =
    `${/<title[^>]*>([\s\S]*?)<\/title>/iu.exec(html)?.[1] ?? ""} ${pageText(html)}`.toLowerCase();
  const tokens = nameTokens(filedName);
  if (tokens.length === 0) {
    return false;
  }
  const hits = tokens.filter((token) =>
    new RegExp(`\\b${token}`, "u").test(text),
  ).length;
  if (tokens.length >= 2 && hits === tokens.length) {
    return true;
  }
  const local =
    text.includes(city.toLowerCase()) ||
    WNY_PLACES.some((place) => text.includes(place.toLowerCase())) ||
    /\bwestern new york\b|\bwny\b/u.test(text);
  return hits >= Math.max(1, Math.ceil(tokens.length * 0.6)) && local;
}

/**
 * The path prefix of an own-site job list, when a careers page links three
 * or more postings under one prefix (`/careers/data-engineer-4/`).
 */
export function ownSiteJobListPrefix(
  html: string,
  pageUrl: string,
): string | null {
  const host = new URL(pageUrl).hostname;
  const counts = new Map<string, number>();
  for (const link of linksInPage(html, pageUrl)) {
    const url = new URL(link.url);
    if (url.hostname !== host) {
      continue;
    }
    const match =
      /^\/((?:[a-z-]+\/)?(?:careers?|jobs?|positions?|openings?|job-openings|employment|opportunities))\/[a-z0-9][a-z0-9-]{3,}\/?$/iu.exec(
        url.pathname,
      );
    if (match) {
      counts.set(match[1]!, (counts.get(match[1]!) ?? 0) + 1);
    }
  }
  let best: [string, number] | undefined;
  for (const entry of counts) {
    if (!best || entry[1] > best[1]) {
      best = entry;
    }
  }
  return best && best[1] >= 3 ? `/${best[0]}/` : null;
}

/** The WordPress REST root a page advertises, if it runs on WordPress. */
export function wordpressApiRoot(html: string, pageUrl: string): string | null {
  const link = /<link\b[^>]*rel=["']https:\/\/api\.w\.org\/["'][^>]*>/iu.exec(
    html,
  )?.[0];
  const href = link ? /href=["']([^"']+)["']/iu.exec(link)?.[1] : null;
  if (!href) {
    return null;
  }
  try {
    return new URL(decodeUrlText(href), pageUrl)
      .toString()
      .replace(/\/+$/u, "");
  } catch {
    return null;
  }
}

/** WordPress's `/wp/v2/types` answer: post types keyed by slug. */
export const WordPressTypesSchema = z.record(
  z.string(),
  z.object({ rest_base: z.string().nullish() }).catch({ rest_base: null }),
);

const JOB_POST_TYPE =
  /(?:^|[-_])(?:jobs?|careers?|positions?|openings?|job[-_]listings?|postings?)(?:$|[-_])/iu;

/** The REST base of a WordPress post type that holds job postings. */
export function wordpressJobPostType(
  types: z.infer<typeof WordPressTypesSchema>,
): string | null {
  for (const [slugName, { rest_base }] of Object.entries(types)) {
    const base = rest_base ?? slugName;
    if (JOB_POST_TYPE.test(slugName) || JOB_POST_TYPE.test(base)) {
      return base;
    }
  }
  return null;
}

/** Careers paths tried when a home page links none. */
export const CAREERS_PATH_GUESSES = [
  "/careers",
  "/jobs",
  "/employment",
] as const;

interface WorkdayFacet {
  facetParameter: string;
  values: Array<WorkdayFacet | WorkdayFacetValue>;
}
interface WorkdayFacetValue {
  id: string;
  descriptor: string;
  count?: number | null | undefined;
}
const WorkdayFacetValueSchema = z.object({
  id: z.string(),
  descriptor: z.string(),
  count: z.number().nullish(),
});
const WorkdayFacetSchema: z.ZodType<WorkdayFacet> = z.lazy(() =>
  z.object({
    facetParameter: z.string(),
    values: z
      .array(z.union([WorkdayFacetSchema, WorkdayFacetValueSchema]))
      .catch([]),
  }),
);
/** The `facets` of a Workday CXS jobs search answer. */
export const WorkdayFacetsSchema = z
  .array(WorkdayFacetSchema.or(z.null()))
  .catch([]);

interface WnyFacetSelection {
  facetParameter: string;
  ids: string[];
  count: number;
}

/** Workday location facet values that name a WNY place. */
export function wnyFacetValues(
  facets: z.infer<typeof WorkdayFacetsSchema>,
  isWny: (descriptor: string) => boolean,
): WnyFacetSelection | null {
  const visit = (facet: WorkdayFacet): WnyFacetSelection | null => {
    for (const child of facet.values) {
      const found = "facetParameter" in child ? visit(child) : null;
      if (found) {
        return found;
      }
    }
    if (
      !/location/iu.test(facet.facetParameter) ||
      /country|region|state/iu.test(facet.facetParameter)
    ) {
      return null;
    }
    const wny = facet.values.filter(
      (value): value is WorkdayFacetValue =>
        "descriptor" in value && isWny(value.descriptor),
    );
    return wny.length > 0
      ? {
          facetParameter: facet.facetParameter,
          ids: wny.map((value) => value.id),
          count: wny.reduce((sum, value) => sum + (value.count ?? 0), 0),
        }
      : null;
  };
  for (const facet of facets) {
    const found = facet ? visit(facet) : null;
    if (found) {
      return found;
    }
  }
  return null;
}
