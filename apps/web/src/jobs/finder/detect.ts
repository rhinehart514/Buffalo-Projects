import { z } from "zod";

import { collectConfiguredSource } from "../acquisition";
import {
  JOB_COLLECTORS,
  type RuntimeCollectorConfig,
} from "../collectorAdapters";
import type { Sector } from "../schema";

import {
  boardConfig,
  boardsInPage,
  boardSystemFromUrl,
  type BoardConfig,
  type BoardMatch,
} from "./boards";
import {
  displayName,
  domainGuesses,
  filedNames,
  isDirectoryHost,
  isParkedPage,
  namesEmployer,
  namesWesternNewYork,
  onlyWnyAddresses,
  ownsAddress,
  pageText,
} from "./names";
import {
  careersLinks,
  linksInPage,
  openingsOnPage,
  sameSite,
  siteHost,
  type Openings,
} from "./pages";
import type { RegisteredSources } from "./registered";
import type { EmployerCheck, EmployerTarget, SourceDefinition } from "./types";
import type { Fetched, FetchFailure, FinderWeb } from "./web";

import { canonicalIdentityKey } from "@/publicData/identity";

/**
 * From an employer's filed name to the source that would read its openings:
 * its website (proven by the site's own words), its careers page, and the
 * hiring system behind it or its own list. A result is a candidate for the
 * gate and a person; nothing here registers a source.
 */
export interface FinderDeps {
  web: FinderWeb;
  registered: RegisteredSources;
  /** The day a candidate was found, `YYYY-MM-DD`. */
  today: string;
}

const PLAN_VEHICLE =
  /\b(?:COMMITTEE OF ADJUSTMENT|GENERAL COMMITTEE|SEC(?:TION)?\.? 125|WELFARE (?:FUND|TRUST)|BENEFITS? (?:FUND|TRUST)|BENEFIT PLAN|HEALTH (?:FUND|TRUST)|TEACHERS(?:'|’)? ASSOCIATION|TRUSTEES OF|LOCAL (?:NO\.? )?\d+|JOINT BOARD)\b/iu;

/** A filing sponsored by a union or benefits vehicle: it hires no one. */
export function isPlanVehicle(filed: string): boolean {
  return PLAN_VEHICLE.test(filed);
}

/** The sector a filer's own NAICS code places it in, when it says plainly. */
export function sectorForBusinessCode(code: string | null): Sector {
  const two = code?.slice(0, 2) ?? "";
  const three = code?.slice(0, 3) ?? "";
  const byTwo = new Map<string, Sector>([
    ["22", "energy_utilities"],
    ["23", "construction_trades"],
    ["31", "manufacturing"],
    ["32", "manufacturing"],
    ["33", "manufacturing"],
    ["42", "logistics_transportation"],
    ["44", "retail_hospitality_food"],
    ["45", "retail_hospitality_food"],
    ["48", "logistics_transportation"],
    ["49", "logistics_transportation"],
    ["52", "finance_insurance"],
    ["61", "education"],
    ["62", "healthcare"],
    ["71", "arts_culture"],
    ["72", "retail_hospitality_food"],
    ["92", "public_service"],
  ]);
  if (three === "813") {
    return "nonprofit_community";
  }
  if (
    ["511", "513", "518", "519"].includes(three) ||
    code?.startsWith("5415")
  ) {
    return "technology";
  }
  if (["512", "515", "516", "517"].includes(three)) {
    return "media";
  }
  return (
    byTwo.get(two) ??
    (["53", "54", "55", "56", "81"].includes(two)
      ? "professional_services"
      : "unknown")
  );
}

export function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/gu, " and ")
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "");
}

type Page = Extract<Fetched, { ok: true }>;

interface Site {
  home: Page;
  /** The home page and the contact or about pages read to prove it. */
  pages: Page[];
  how: string;
}

const ABOUT = /\b(?:contact|about|locations?|who we are|our company)\b/iu;

function aboutLinks(home: Page): string[] {
  const found = linksInPage(home.html, home.url)
    .filter(
      (link) =>
        sameSite(link.url, home.url) &&
        link.url !== home.url &&
        ABOUT.test(
          `${link.text} ${new URL(link.url).pathname.replace(/[-_/]/gu, " ")}`,
        ),
    )
    .sort(
      (a, b) =>
        Number(/contact/iu.test(b.url)) - Number(/contact/iu.test(a.url)),
    )
    .map((link) => link.url);
  return found.length > 0
    ? [...new Set(found)].slice(0, 3)
    : ["/contact", "/contact-us", "/about"].map((path) =>
        new URL(path, home.url).toString(),
      );
}

type Proof =
  | { site: Site }
  | { why: FetchFailure | "unproven"; detail: string };

/** Accepts a site only when its own words name the employer, in WNY. */
async function proveSite(
  start: string,
  target: EmployerTarget,
  web: FinderWeb,
  how: string,
  proposed = false,
): Promise<Proof> {
  let home = await web.get(start);
  if (!home.ok && home.why === "unreachable" && proposed) {
    // Some sites answer only with "www.", some only without.
    const other = new URL(start);
    other.hostname = other.hostname.startsWith("www.")
      ? other.hostname.slice(4)
      : `www.${other.hostname}`;
    const retry = await web.get(other.toString());
    home = retry.ok ? retry : home;
  }
  if (!home.ok) {
    return { why: home.why, detail: `${start}: ${home.detail}` };
  }
  const host = new URL(home.url).hostname;
  if (isDirectoryHost(host) || boardSystemFromUrl(home.url)) {
    return {
      why: "unproven",
      detail: `${host} describes employers or hosts boards`,
    };
  }
  if (isParkedPage(home.html)) {
    return { why: "unproven", detail: `${host} is a parked domain` };
  }
  // A domain that redirects still names what it was asked for.
  const hosts = `${siteHost(start).split(".")[0]}-${siteHost(home.url)}`;
  if (!proposed && !ownsAddress(home.html, target.name, host)) {
    return { why: "unproven", detail: `${host} only mentions the name` };
  }
  const pages = [home];
  let text = pageText(home.html);
  const named = () => namesEmployer(text, target.name, hosts, proposed, host);
  const proven = () => named() && namesWesternNewYork(text, target.city);
  if (!proven()) {
    for (const link of aboutLinks(home)) {
      const page = await web.get(link);
      if (page.ok && sameSite(page.url, home.url)) {
        pages.push(page);
        text += ` ${pageText(page.html)}`;
        if (proven()) {
          break;
        }
      }
    }
  }
  if (!proven()) {
    const missing = named() ? "a Western New York place" : "the employer";
    return { why: "unproven", detail: `${host} does not name ${missing}` };
  }
  return { site: { home, pages, how } };
}

interface Website {
  site: Site | null;
  /** Why the proposed site could not be read, when that is what stopped it. */
  refused: "robots-blocked" | "blocked" | null;
  notes: string[];
}

async function findWebsite(
  target: EmployerTarget,
  web: FinderWeb,
): Promise<Website> {
  const notes: string[] = [];
  let refused: Website["refused"] = null;
  const proposed = [
    target.website,
    target.careersUrl && !boardSystemFromUrl(target.careersUrl)
      ? new URL("/", target.careersUrl).toString()
      : undefined,
  ].filter((url): url is string => Boolean(url));
  for (const url of [...new Set(proposed)]) {
    const origin = new URL("/", url).toString();
    const proof = await proveSite(
      origin,
      target,
      web,
      "proposed, then proven by the site",
      true,
    );
    if ("site" in proof) {
      return { site: proof.site, refused: null, notes };
    }
    notes.push(`proposed ${proof.detail}`);
    if (proof.why === "robots") {
      refused = "robots-blocked";
    } else if (proof.why === "challenge") {
      refused = "blocked";
    }
  }
  for (const domain of domainGuesses(target.name, target.businessCode)) {
    const host = (await web.resolves(domain))
      ? domain
      : (await web.resolves(`www.${domain}`))
        ? `www.${domain}`
        : null;
    if (!host) {
      continue;
    }
    const proof = await proveSite(
      `https://${host}/`,
      target,
      web,
      `guessed ${domain}, proven by the site`,
    );
    if ("site" in proof) {
      return { site: proof.site, refused: null, notes };
    }
  }
  return { site: null, refused, notes };
}

interface Careers {
  careersUrl: string | null;
  boards: BoardMatch[];
  /** Pages read on the way, the home page first. */
  pages: Page[];
  listing: { page: Page; openings: Openings } | null;
  refused: "robots-blocked" | "blocked" | null;
  notes: string[];
}

const PATH_GUESSES = [
  "/careers",
  "/jobs",
  "/employment",
  "/careers.html",
  "/join-our-team",
  "/about/careers",
];
const MAX_CAREERS_PAGES = 7;

async function sitemapCareers(home: Page, web: FinderWeb): Promise<string[]> {
  const sitemap = await web.get(new URL("/sitemap.xml", home.url).toString());
  if (!sitemap.ok) {
    return [];
  }
  const urls = [...sitemap.html.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/giu)].map(
    (match) => match[1]!,
  );
  return urls
    .filter((url) =>
      /\/(?:careers?|jobs|employment|join-our-team|work-with-us)(?:\.\w+)?\/?$/iu.test(
        url,
      ),
    )
    .slice(0, 2);
}

async function readCareers(
  site: Site,
  target: EmployerTarget,
  web: FinderWeb,
): Promise<Careers> {
  const found: Careers = {
    careersUrl: null,
    boards: [],
    pages: [...site.pages],
    listing: null,
    refused: null,
    notes: [],
  };
  const { home } = site;
  const addBoards = (matches: readonly BoardMatch[]) => {
    for (const match of matches) {
      if (
        !found.boards.some(
          (known) => known.url === match.url && known.system === match.system,
        )
      ) {
        found.boards.push(match);
      }
    }
  };
  addBoards(site.pages.flatMap((page) => boardsInPage(page.html, page.url)));

  const queue: string[] = [];
  if (
    target.careersUrl &&
    (sameSite(target.careersUrl, home.url) ||
      (boardSystemFromUrl(target.careersUrl) &&
        site.pages.some((page) =>
          page.html.includes(new URL(target.careersUrl!).hostname),
        )))
  ) {
    queue.push(target.careersUrl);
  }
  queue.push(...careersLinks(home.html, home.url, "home").slice(0, 3));
  let guessed = false;
  if (queue.length === 0) {
    queue.push(
      ...PATH_GUESSES.map((path) => new URL(path, home.url).toString()),
    );
    queue.push(...(await sitemapCareers(home, web)));
    guessed = true;
  }
  const seen = new Set<string>([home.url]);
  let read = 0;
  while (queue.length > 0 && read < MAX_CAREERS_PAGES) {
    const link = queue.shift()!;
    if (seen.has(link)) {
      continue;
    }
    seen.add(link);
    const system = boardSystemFromUrl(link);
    if (system) {
      addBoards([{ system, url: link, evidence: "url" }]);
      found.careersUrl ??= link;
      continue;
    }
    const page = await web.get(link);
    read += 1;
    if (!page.ok) {
      if (!guessed && (page.why === "robots" || page.why === "challenge")) {
        found.refused = page.why === "robots" ? "robots-blocked" : "blocked";
        found.careersUrl ??= link;
        found.notes.push(page.detail);
      }
      continue;
    }
    // A guessed path that lands back on the home page is no careers page.
    if (
      new URL(page.url).pathname === "/" &&
      sameSite(page.url, home.url) &&
      siteHost(page.url) === siteHost(home.url)
    ) {
      continue;
    }
    seen.add(page.url);
    if (
      guessed &&
      !/career|employ|job|join|opening/iu.test(
        pageText(page.html).slice(0, 4000),
      )
    ) {
      continue;
    }
    found.pages.push(page);
    found.careersUrl ??= page.url;
    addBoards(boardsInPage(page.html, page.url));
    const openings = openingsOnPage(page.html, page.url);
    // A list on someone else's domain is a hosted board we do not know.
    if (
      openings.how &&
      sameSite(page.url, home.url) &&
      (!found.listing ||
        openings.titles.length > found.listing.openings.titles.length)
    ) {
      found.listing = { page, openings };
      found.careersUrl = page.url;
    }
    if (found.boards.length === 0) {
      queue.unshift(
        ...careersLinks(page.html, page.url, "careers").slice(0, 2),
      );
    }
    if (guessed && found.pages.length > site.pages.length) {
      for (let index = queue.length - 1; index >= 0; index -= 1) {
        if (PATH_GUESSES.some((path) => queue[index]!.endsWith(path))) {
          queue.splice(index, 1);
        }
      }
    }
  }
  // A paylocity posting link names its board only on its own page.
  const posting = found.boards.find(
    (match) => match.system === "paylocity" && /\/details\//iu.test(match.url),
  );
  if (
    posting &&
    !found.boards.some((match) => /\/jobs\/all\//iu.test(match.url))
  ) {
    const page = await web.get(posting.url);
    if (page.ok) {
      addBoards(boardsInPage(page.html, page.url));
    }
  }
  return found;
}

/** The requests a collector would make, listed without sending any. */
async function plannedUrls(definition: SourceDefinition): Promise<string[]> {
  if (!Object.hasOwn(JOB_COLLECTORS, definition.collector.adapter)) {
    return [];
  }
  const urls: string[] = [];
  const runtime = {
    ...definition.source,
    canonicalSourceId: definition.source.sourceId,
    ...definition.collector,
    source: definition.source,
  };
  // SAFETY: boardConfig checked these fields against the adapter's schema, and
  // collectorConfigs.ts merges a definition into a runtime config the same way.
  await collectConfiguredSource(runtime as RuntimeCollectorConfig, {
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

async function robotsDisallows(
  definition: SourceDefinition,
  web: FinderWeb,
): Promise<string | null> {
  for (const url of await plannedUrls(definition)) {
    const verdict = await web.allowed(url);
    if (!verdict.allowed && verdict.reason === "disallowed") {
      return url;
    }
  }
  return null;
}

/** The name as the employer's site writes it, when it is the filed name. */
function organizationName(target: EmployerTarget, site: Site | null): string {
  const filed = filedNames(target.name)[0] ?? target.name;
  const own = site
    ? /<meta\b[^>]*property=["']og:site_name["'][^>]*content=["']([^"']+)["']/iu.exec(
        site.home.html,
      )?.[1]
    : undefined;
  return own && canonicalIdentityKey(own) === canonicalIdentityKey(filed)
    ? own.trim()
    : displayName(filed);
}

/** The names a home page gives itself: its site name and title parts. */
function ownNames(html: string): string[] {
  const title = /<title[^>]*>([^<]*)<\/title>/iu.exec(html)?.[1] ?? "";
  const site =
    /<meta\b[^>]*property=["']og:site_name["'][^>]*content=["']([^"']+)["']/iu.exec(
      html,
    )?.[1];
  return [site, ...title.split(/\s[|\-–—:]\s|\s?\|\s?|&#8211;|&ndash;/u)]
    .map((name) => name?.trim() ?? "")
    .filter(Boolean);
}

/** A source for a board or a careers page, in the registry's shape. */
function sourceDefinition(
  target: EmployerTarget,
  organization: string,
  sourceUrl: string,
  board: BoardConfig,
  wnyOnly: boolean,
  today: string,
): SourceDefinition {
  const { collector } = board;
  const syndicated = collector.adapter === "direct-employers";
  const workdayBoard = z.string().safeParse(collector["board"]);
  const id = workdayBoard.success ? `-${workdayBoard.data}` : "";
  return {
    source: {
      sourceId: slug(`${organization}-${siteHost(sourceUrl)}${id}`),
      organization,
      sourceUrl,
      sourceTier: syndicated ? "secondary" : "canonical-employer",
      sector: sectorForBusinessCode(target.businessCode),
      geography: `${displayName(target.city)}, Western New York`,
      platform: board.platform,
      verifiedAt: today,
    },
    collector,
    policy: {
      automatic: true,
      authoritative: !syndicated,
      localInventory: wnyOnly,
      wnyCompany: !syndicated,
    },
  };
}

/** Where one employer's openings can be read from, if anywhere. */
export async function detectEmployer(
  target: EmployerTarget,
  deps: FinderDeps,
): Promise<EmployerCheck> {
  const { web, registered } = deps;
  const check: EmployerCheck = {
    name: target.name,
    city: target.city,
    businessCode: target.businessCode,
    activeParticipants: target.activeParticipants,
    checkedAt: new Date().toISOString(),
    website: null,
    careersUrl: null,
    system: null,
    boards: [],
    status: "no-website-found",
    registeredAs: null,
    candidate: null,
    openings: [],
    notes: [],
  };
  const already = (sourceId: string, how: string): EmployerCheck => ({
    ...check,
    status: "already-registered",
    registeredAs: sourceId,
    notes: [...check.notes, how],
  });
  if (isPlanVehicle(target.name)) {
    return {
      ...check,
      status: "plan-vehicle",
      notes: ["sponsor is a union or benefits vehicle, not a hiring employer"],
    };
  }

  const website = await findWebsite(target, web);
  check.notes.push(...website.notes);
  const { site } = website;
  if (!site) {
    return { ...check, status: website.refused ?? "no-website-found" };
  }
  check.website = {
    url: new URL("/", site.home.url).toString(),
    how: site.how,
  };
  const bySite = registered.bySite(site.home.url);
  if (bySite) {
    return already(bySite, "its website is a registered source's website");
  }
  const byName = ownNames(site.home.html)
    .map((name) => registered.byName(name))
    .find(Boolean);
  if (byName) {
    return already(byName, "its website calls itself a registered employer");
  }

  const careers = await readCareers(site, target, web);
  check.notes.push(...careers.notes);
  check.careersUrl = careers.careersUrl;
  check.boards = careers.boards.map(({ system, url }) => ({ system, url }));
  const organization = organizationName(target, site);
  const wnyOnly =
    (target.activeParticipants ?? 0) < 1000 &&
    onlyWnyAddresses(
      careers.pages.map((page) => pageText(page.html)).join(" "),
    );

  if (careers.boards.length > 0) {
    const context = {
      organization,
      city: displayName(target.city),
      html: careers.pages.map((page) => page.html).join("\n"),
      pageUrl: careers.pages.at(-1)!.url,
    };
    const configured = careers.boards.flatMap((match) => {
      const board = boardConfig(match, context);
      return board ? [{ match, board }] : [];
    });
    for (const { match, board } of configured) {
      const sourceId = registered.byBoard(board.boardKey);
      if (sourceId) {
        check.system = match.system;
        return already(sourceId, `its board is registered: ${match.url}`);
      }
    }
    // A board its own domain serves comes after one it links by address.
    configured.sort(
      (a, b) =>
        Number(a.match.evidence === "markup") -
        Number(b.match.evidence === "markup"),
    );
    let refused: string | null = null;
    for (const { match, board } of configured) {
      const definition = sourceDefinition(
        target,
        organization,
        match.evidence === "url" ? match.url : (check.careersUrl ?? match.url),
        board,
        wnyOnly,
        deps.today,
      );
      const disallowed = await robotsDisallows(definition, web);
      if (!disallowed) {
        return {
          ...check,
          status: "candidate",
          system: match.system,
          candidate: definition,
        };
      }
      refused = match.system;
      check.notes.push(`robots.txt disallows ${disallowed}`);
    }
    if (refused) {
      return { ...check, status: "robots-blocked", system: refused };
    }
    const ukg = careers.boards.find((match) => match.system === "ukg");
    if (ukg) {
      check.notes.push(
        "UKG's recruiting hosts disallow the search path in robots.txt",
      );
      return { ...check, status: "robots-blocked", system: "ukg" };
    }
    return {
      ...check,
      status: "no-adapter",
      system: careers.boards[0]!.system,
    };
  }

  if (careers.listing) {
    const { page, openings } = careers.listing;
    const board: BoardConfig = {
      collector: {
        adapter: "careers-page",
        opportunityKind: "job",
        pageUrl: page.url,
      },
      boardKey: `careers-page:${page.url}`,
      platform: `Careers page on ${siteHost(page.url)}`,
    };
    return {
      ...check,
      status: "candidate",
      system: "careers-page",
      openings: openings.titles.slice(0, 8),
      candidate: sourceDefinition(
        target,
        organization,
        page.url,
        board,
        wnyOnly,
        deps.today,
      ),
      notes: [...check.notes, `openings read from ${openings.how}`],
    };
  }
  return {
    ...check,
    status:
      careers.refused ??
      (careers.careersUrl ? "no-openings-listed" : "no-careers-page"),
  };
}
