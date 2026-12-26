import { z } from "zod";

import { JOB_COLLECTORS } from "../collectorAdapters";

import { linksInPage, urlsInPage } from "./pages";
import type { SourceDefinition } from "./types";

/**
 * The hiring systems a URL or a page can name, and the collector config each
 * one's board URL implies. Every config is checked against its collector's
 * own schema before it leaves here.
 */

export interface BoardMatch {
  system: string;
  url: string;
  evidence: "url" | "markup";
}

interface Rule {
  system: string;
  host: RegExp;
  path?: RegExp;
}

const RULES: readonly Rule[] = [
  { system: "workday", host: /\.myworkday(?:jobs|site)\.com$/u },
  { system: "icims", host: /\.icims\.com$/u },
  {
    system: "greenhouse",
    host: /^(?:job-)?boards(?:\.eu)?\.greenhouse\.io$|^boards-api\.greenhouse\.io$/u,
  },
  { system: "lever", host: /^jobs(?:\.eu)?\.lever\.co$/u },
  {
    system: "paylocity",
    host: /^recruiting\.paylocity\.com$/u,
    path: /\/(?:recruiting|jobs)\//iu,
  },
  { system: "adp", host: /^workforcenow\.adp\.com$/u, path: /recruitment/iu },
  { system: "adp-myjobs", host: /^(?:myjobs|recruiting)\.adp\.com$/u },
  { system: "ukg", host: /^recruiting\d*\.ultipro\.com$/u, path: /jobboard/iu },
  { system: "ukg", host: /\.ukg\.net$/u, path: /jobboard|careers/iu },
  { system: "ukg-ready", host: /\.saashr\.com$/u, path: /careers|jobs/iu },
  {
    system: "isolved",
    host: /^(?!www\.)[a-z0-9-]+\.(?:isolvedhire|applicantpro)\.com$/u,
  },
  {
    system: "applicantstack",
    host: /^(?!www\d*\.)[a-z0-9-]+\.applicantstack\.com$/u,
  },
  { system: "crelate", host: /^jobs\.crelate\.com$/u, path: /^\/portal\//iu },
  { system: "direct-employers", host: /\.dejobs\.org$/u },
  { system: "eightfold", host: /\.eightfold\.ai$/u },
  {
    system: "infor",
    host: /\.(?:infor|inforcloudsuite)\.com$/u,
    path: /\/(?:hcm|lmghr)\//iu,
  },
  { system: "loxo", host: /(?:^|\.)app\.loxo\.co$/u },
  { system: "mycivilservice", host: /\.mycivilservice\.com$/u },
  { system: "recruitfront", host: /\.recruitfront\.com$/u },
  { system: "schoolspring", host: /^[a-z0-9-]+\.schoolspring\.com$/u },
  { system: "peopleadmin", host: /\.peopleadmin\.com$/u },
  { system: "pinpoint", host: /\.pinpointhq\.com$/u },
  { system: "prismhr-hire", host: /^(?!www\.)[a-z0-9-]+\.prismhr-hire\.com$/u },
  {
    system: "successfactors",
    host: /\.successfactors\.(?:com|eu)$|^jobs\.sap\.com$/u,
    path: /career|job/iu,
  },
  {
    system: "oracle",
    host: /\.oraclecloud\.com$/u,
    path: /CandidateExperience/iu,
  },
  { system: "taleo", host: /\.taleo\.net$/u },
  {
    system: "bamboohr",
    host: /^(?!www\.)[a-z0-9-]+\.bamboohr\.com$/u,
    path: /^\/(?:careers|jobs)/iu,
  },
  {
    system: "paycom",
    host: /(?:^|\.)paycomonline\.(?:net|com)$/u,
    path: /\/ats\/|jobs|career/iu,
  },
  { system: "paycor", host: /(?:^|\.)recruitingbypaycor\.com$/u },
  {
    system: "dayforce",
    host: /(?:^|\.)dayforcehcm\.com$/u,
    path: /CandidatePortal|jobs|^\/[a-z]{2}-[A-Z]{2}\//u,
  },
  {
    system: "paychex",
    host: /^recruiting\.paychex\.com$|\.apply\.paychex\.com$/u,
  },
  {
    system: "smartrecruiters",
    host: /^(?:jobs|careers)\.smartrecruiters\.com$/u,
  },
  { system: "jobvite", host: /^jobs\.jobvite\.com$/u },
  { system: "jazzhr", host: /\.applytojob\.com$/u },
  { system: "ashby", host: /^jobs\.ashbyhq\.com$/u },
  { system: "workable", host: /^apply\.workable\.com$/u },
  { system: "breezy", host: /\.breezy\.hr$/u },
  { system: "careerplug", host: /\.careerplug\.com$/u },
  { system: "brassring", host: /(?:^|\.)brassring\.com$/u },
  { system: "cornerstone", host: /\.csod\.com$/u },
  {
    system: "neogov",
    host: /(?:^|\.)governmentjobs\.com$/u,
    path: /careers/iu,
  },
  { system: "frontline", host: /(?:^|\.)applitrack\.com$/u },
  { system: "healthcaresource", host: /\.healthcaresource\.com$/u },
  { system: "hirebridge", host: /(?:^|\.)hirebridge\.com$/u },
  { system: "clearcompany", host: /\.clearcompany\.com$/u },
  { system: "hrmdirect", host: /\.hrmdirect\.com$/u },
  { system: "talentreef", host: /(?:^|\.)(?:talentreef|jobappnetwork)\.com$/u },
  { system: "rippling", host: /^ats\.rippling\.com$/u },
  { system: "teamtailor", host: /\.teamtailor\.com$/u },
  { system: "zoho", host: /\.zohorecruit\.com$/u },
  { system: "apploi", host: /(?:^|\.)apploi\.com$/u },
  { system: "hireology", host: /^careers\.hireology\.com$/u },
  { system: "workstream", host: /(?:^|\.)workstream\.us$/u },
  { system: "gusto", host: /^jobs\.gusto\.com$/u },
  { system: "onecruiter", host: /\.onecruiter\.com$/u },
  { system: "indeed", host: /(?:^|\.)indeed\.com$/u, path: /^\/cmp\/.+/u },
];

export function boardSystemFromUrl(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (/\.(?:js|css|png|jpe?g|svg|woff2?)$/iu.test(parsed.pathname)) {
    return null;
  }
  return (
    RULES.find(
      (rule) =>
        rule.host.test(host) && (!rule.path || rule.path.test(parsed.pathname)),
    )?.system ?? null
  );
}

/** Markup that names a system serving pages on the employer's own domain. */
const MARKUP: ReadonlyArray<{ system: string; marker: RegExp }> = [
  { system: "phenom", marker: /cdn\.phenompeople\.com/iu },
  { system: "successfactors", marker: /rmkcdn\.successfactors\.com/iu },
  {
    system: "icims-career-site",
    marker: /assets\.jibecdn\.com|app\.jibecdn\.com|window\._jibe/iu,
  },
  { system: "talentbrew", marker: /tbcdn\.talentbrew\.com/iu },
  {
    system: "paradox",
    marker:
      /__PRELOAD_STATE__[\s\S]{0,4000}requisitionID|paradox\.ai\/career/iu,
  },
  {
    system: "civicplus",
    marker: /CivicEngage[\s\S]*Jobs\.aspx|Jobs\.aspx[\s\S]*CivicPlus/iu,
  },
];

/** The hiring systems a page names, URL evidence first. */
export function boardsInPage(html: string, pageUrl: string): BoardMatch[] {
  const matches: BoardMatch[] = [];
  const seen = new Set<string>();
  for (const url of [pageUrl, ...urlsInPage(html, pageUrl)]) {
    const system = boardSystemFromUrl(url);
    if (system && !seen.has(url)) {
      seen.add(url);
      matches.push({ system, url, evidence: "url" });
    }
  }
  for (const { system, marker } of MARKUP) {
    if (
      marker.test(html) &&
      !matches.some((match) => match.system === system)
    ) {
      matches.push({ system, url: pageUrl, evidence: "markup" });
    }
  }
  return matches;
}

/** What the employer and its pages supply beyond the board URL. */
export interface BoardContext {
  organization: string;
  city: string;
  html: string;
  pageUrl: string;
}

export interface BoardConfig {
  collector: SourceDefinition["collector"];
  /** What identifies the board across sources, to spot one already read. */
  boardKey: string;
  platform: string;
}

const CareersPageSchema = z.strictObject({
  adapter: z.literal("careers-page"),
  opportunityKind: z.literal("job").optional(),
  pageUrl: z.string().url(),
  allowedHosts: z.array(z.string()).optional(),
});

/** The collector's own schema; `careers-page` has its contract until it lands. */
export function collectorSchema(adapter: string): z.ZodType {
  const collectors: Record<string, { schema: z.ZodType }> = JOB_COLLECTORS;
  const found = collectors[adapter]?.schema;
  if (found) {
    return found;
  }
  if (adapter === "careers-page") {
    return CareersPageSchema;
  }
  throw new Error(`No job collector named ${adapter}`);
}

type Fields = Omit<SourceDefinition["collector"], "adapter">;

function config(
  adapter: string,
  fields: Fields,
  boardKey: string,
  platform: string,
): BoardConfig | null {
  const collector = { adapter, opportunityKind: "job", ...fields };
  return collectorSchema(adapter).safeParse(collector).success
    ? { collector, boardKey: boardKey.toLowerCase(), platform }
    : null;
}

function workday(url: URL): BoardConfig | null {
  // "gohealthuc…/External?q=UPMC" is another company's board, filtered.
  const brand = url.searchParams.get("q")?.toLowerCase();
  if (brand && !url.hostname.toLowerCase().includes(brand)) {
    return null;
  }
  const host = /^([a-z0-9-]+)\.wd\d+\.myworkday(?:jobs|site)\.com$/iu.exec(
    url.hostname,
  );
  if (!host) {
    return null;
  }
  const parts = url.pathname.split("/").filter(Boolean);
  let tenant = host[1]!;
  let rest = parts;
  if (parts[0] === "wday" && parts[1] === "cxs") {
    tenant = parts[2] ?? tenant;
    rest = parts.slice(3);
  } else if (parts[0] === "recruiting") {
    tenant = parts[1] ?? tenant;
    rest = parts.slice(2);
  } else if (/^[a-z]{2}(?:-[A-Z]{2})?$/u.test(parts[0] ?? "")) {
    rest = parts.slice(1);
  }
  const board = rest[0];
  if (!board || ["job", "details", "login", "apply"].includes(board)) {
    return null;
  }
  return config(
    "workday-cxs",
    {
      host: `https://${url.hostname}`,
      discovery: "sitemap",
      tenant,
      board,
      searchText: "",
      pageSize: 20,
      maxPages: 50,
      maxJobs: 1000,
      includeDetails: true,
    },
    `workday:${tenant}:${board}`,
    `Workday (${tenant} tenant, ${board} board)`,
  );
}

function infor(url: URL): BoardConfig | null {
  const root = /^(.*?\/(?:hcm|lmghr)\/Jobs)(?:\/|$)/iu.exec(url.pathname)?.[1];
  const full = decodeURIComponent(`${url.pathname}${url.search}`);
  const form = /JobBoard\((\w+),([\w-]+)\)/u.exec(full);
  const organization = form?.[1] ?? /HROrganization=([\w-]+)/iu.exec(full)?.[1];
  const board = form?.[2] ?? /JobBoard=([\w-]+)/iu.exec(full)?.[1];
  if (!root || !organization || !board) {
    return null;
  }
  return config(
    "infor-landmark-jobs",
    {
      appUrl: `${url.origin}${root}`,
      hrOrganization: organization,
      jobBoards: [board],
      pageSize: 100,
      maxJobs: 1000,
      includeDetails: true,
    },
    `infor:${url.host}:${organization}`,
    `Infor Landmark job board (${url.host}, ${organization} ${board})`,
  );
}

/**
 * Hiring systems whose board is a page of links to posting pages that carry a
 * JobPosting. Reading another one of this shape is a row here. Before adding
 * one, read its robots.txt and its terms: neither may bar what we do.
 */
const LINKED_BOARDS: ReadonlyArray<{
  system: string;
  platform: string;
  /** The employer's board from any of its addresses, or null. */
  listUrl: (url: URL) => string | null;
  jobPathPattern: string;
  pageParam?: string;
}> = [
  {
    system: "careerplug",
    platform: "CareerPlug",
    listUrl: (url) =>
      /^(?:www|app|help)\./u.test(url.hostname) ? null : `${url.origin}/jobs`,
    jobPathPattern: "^/jobs/(?<id>\\d+)/?$",
    pageParam: "page",
  },
  {
    system: "hireology",
    platform: "Hireology",
    listUrl: (url) => {
      const employer = url.pathname.split("/")[1];
      return employer ? `${url.origin}/${employer}` : null;
    },
    jobPathPattern: "^/[^/]+/(?<id>\\d+)/description/?$",
  },
];

function linkedBoard(match: BoardMatch): BoardConfig | null {
  const board = LINKED_BOARDS.find((entry) => entry.system === match.system);
  const listUrl = board?.listUrl(new URL(match.url));
  if (!board || !listUrl) {
    return null;
  }
  const { jobPathPattern, pageParam, platform } = board;
  return config(
    "jsonld-list",
    { listUrl, jobPathPattern, pageParam: pageParam ?? undefined },
    `${match.system}:${listUrl}`,
    `${platform} (${new URL(listUrl).host})`,
  );
}

/** The collector config a match implies, or null when its URL is not enough. */
export function boardConfig(
  match: BoardMatch,
  context: BoardContext,
): BoardConfig | null {
  const url = new URL(match.url);
  const host = url.hostname.toLowerCase();
  const parts = url.pathname.split("/").filter(Boolean);
  const origin = `https://${host}`;
  switch (match.system) {
    case "workday":
      return workday(url);
    case "greenhouse": {
      const token =
        url.searchParams.get("for") ??
        (parts[0] === "v1" ? parts[2] : parts[0]);
      return token && !["embed", "job_board"].includes(token)
        ? config(
            "greenhouse-board-api",
            {
              apiBaseUrl: "https://boards-api.greenhouse.io/v1/boards",
              boardToken: token,
              maxJobs: 1000,
              includeDetails: false,
            },
            `greenhouse:${token}`,
            `Greenhouse (${token} board)`,
          )
        : null;
    }
    case "lever":
      return parts[0]
        ? config(
            "lever-postings-api",
            {
              apiBaseUrl: "https://api.lever.co/v0/postings",
              companySlug: parts[0],
              pageSize: 100,
              maxPages: 50,
              maxJobs: 1000,
              includeDetails: true,
            },
            `lever:${parts[0]}`,
            `Lever (${parts[0]} postings)`,
          )
        : null;
    case "icims":
      // The vendor's own pages are not anyone's portal.
      return /^(?:www|cdn|static|media|c-)/u.test(host)
        ? null
        : config(
            "icims-portal",
            { portalUrl: origin, maxJobs: 1000 },
            `icims:${host}`,
            `iCIMS portal (${host})`,
          );
    case "icims-career-site":
      return config(
        "icims-career-site",
        {
          siteUrl: origin,
          query: { state: "New York" },
          pageSize: 100,
          maxJobs: 1000,
        },
        `icims-site:${host}`,
        `iCIMS career site (${host})`,
      );
    case "paylocity": {
      const index = parts.findIndex((part) => part.toLowerCase() === "all");
      const guid = index < 0 ? undefined : parts[index + 1];
      if (!guid || !/^[0-9a-f-]{36}$/iu.test(guid)) {
        return null;
      }
      const name = parts[index + 2] ? `/${parts[index + 2]}` : "";
      return config(
        "paylocity-board",
        {
          boardUrl: `https://recruiting.paylocity.com/recruiting/jobs/All/${guid}${name}`,
          maxJobs: 1000,
          includeDetails: true,
        },
        `paylocity:${guid}`,
        "Paylocity (public recruiting board)",
      );
    }
    case "adp": {
      const cid = url.searchParams.get("cid");
      const ccId = url.searchParams.get("ccId");
      return cid && /^[0-9a-f-]{36}$/iu.test(cid)
        ? config(
            "adp-workforce-now",
            {
              cid,
              // The default center is left unsaid, as registered boards do.
              ccId: ccId && ccId !== "19000101_000001" ? ccId : undefined,
              maxJobs: 500,
              includeDetails: true,
            },
            `adp:${cid}:${ccId ?? "19000101_000001"}`,
            "ADP Workforce Now career center",
          )
        : null;
    }
    case "isolved":
      return config(
        "isolved-hire-sitemap",
        { boardUrl: origin, maxJobs: 500 },
        `isolved:${host}`,
        `isolved Hire (${host})`,
      );
    case "applicantstack":
      return config(
        "applicantstack-board",
        { boardUrl: origin, maxJobs: 500 },
        `applicantstack:${host}`,
        `ApplicantStack (${host})`,
      );
    case "crelate":
      return parts[1]
        ? config(
            "crelate-rss",
            { tenant: parts[1] },
            `crelate:${parts[1]}`,
            `Crelate (${parts[1]} portal)`,
          )
        : null;
    case "direct-employers":
      return config(
        "direct-employers",
        { siteUrl: origin, company: context.organization },
        `dejobs:${host}`,
        `DirectEmployers (${host})`,
      );
    case "eightfold": {
      const domain = url.searchParams.get("domain");
      return domain
        ? config(
            "eightfold-career-site",
            {
              siteUrl: origin,
              domain,
              location: "Buffalo, NY",
              distanceKm: 160,
            },
            `eightfold:${domain}`,
            `Eightfold career site (${host})`,
          )
        : null;
    }
    case "infor":
      return infor(url);
    case "loxo": {
      const careers = parts.indexOf("careers");
      const slug = careers >= 0 ? parts[careers + 1] : parts[0];
      return slug
        ? config(
            "loxo-board",
            { boardUrl: `${origin}/${parts.join("/")}` },
            `loxo:${host}/${parts.join("/")}`,
            "Loxo employer board",
          )
        : null;
    }
    case "recruitfront": {
      const tenant = host.split(".")[0]!;
      return config(
        "recruitfront-board",
        { boardUrl: origin, tenants: [tenant], maxJobs: 1000 },
        `recruitfront:${tenant}`,
        "RecruitFront job board",
      );
    }
    case "schoolspring":
      return /^(?:www|api)\./u.test(host)
        ? null
        : config(
            "schoolspring-board",
            { domains: [host], pageSize: 100, maxPages: 10, maxJobs: 1000 },
            `schoolspring:${host}`,
            `SchoolSpring (${host})`,
          );
    case "peopleadmin":
      return config(
        "peopleadmin-atom",
        { siteUrl: origin, includeDetails: true, maxJobs: 1000 },
        `peopleadmin:${host}`,
        `PeopleAdmin (${host} Atom feed)`,
      );
    case "pinpoint":
      return config(
        "pinpoint-postings-json",
        { siteUrl: origin, maxJobs: 1000 },
        `pinpoint:${host}`,
        `Pinpoint (${host})`,
      );
    case "prismhr-hire":
      return config(
        "prismhr-hire-rss",
        { boardUrl: origin, maxJobs: 500 },
        `prismhr-hire:${host}`,
        `PrismHR Hiring (${host})`,
      );
    case "successfactors":
      // The RSS adapter reads Recruiting Marketing sites on the employer's
      // own host; a successfactors.com address is the sign-in application.
      return match.evidence === "markup"
        ? config(
            "successfactors-rss",
            { siteUrl: origin, locale: "en_US", maxJobs: 1000 },
            `successfactors:${host}`,
            `SuccessFactors Recruiting Marketing (${host})`,
          )
        : null;
    case "phenom":
      return config(
        "phenom-career-site",
        { siteUrl: origin, states: ["New York"] },
        `phenom:${host}`,
        `Phenom career site (${host})`,
      );
    case "paradox":
      return config(
        "paradox-career-site",
        { siteUrl: origin, states: ["New York"] },
        `paradox:${host}`,
        `Paradox career site (${host})`,
      );
    case "talentbrew": {
      const location = linksInPage(context.html, context.pageUrl).find((link) =>
        /\/location\/new-york-jobs\//u.test(link.url),
      );
      if (!location) {
        return null;
      }
      const page = new URL(location.url);
      return config(
        "talentbrew-location-pages",
        { siteUrl: page.origin, locationPath: page.pathname },
        `talentbrew:${page.hostname}`,
        `TalentBrew career site (${page.hostname})`,
      );
    }
    case "civicplus":
      return /\/Jobs\.aspx$/iu.test(url.pathname)
        ? config(
            "civicplus-jobs",
            {
              jobsUrl: `${origin}${url.pathname}`,
              location: `${context.city}, NY`,
              maxJobs: 1000,
            },
            `civicplus:${host}`,
            `CivicPlus job postings (${host})`,
          )
        : null;
    default:
      return linkedBoard(match);
  }
}
