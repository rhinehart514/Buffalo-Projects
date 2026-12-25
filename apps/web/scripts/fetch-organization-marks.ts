#!/usr/bin/env tsx
/**
 * Caches each listed organization's logo from its own homepage, once, run by
 * hand. Runtime code reads the generated manifest; it never fetches a logo.
 *
 *   pnpm --filter @buffalo/web exec tsx scripts/fetch-organization-marks.ts
 *
 * Who: every employer in the jobs snapshot and the job organization catalog,
 * every organization a job source names, and every event host. Opted-out
 * employers are dropped before anything is requested.
 *
 * Where: the organization's own site, from what we already hold (a careers
 * page or event page on its own domain), else `WEBSITES` below. Either way
 * the homepage must say it is that organization (title or og:site_name, or
 * the host spelling its name) before its logo is taken.
 *
 * How: robots.txt first, then one homepage request, then the best declared
 * mark (markPicker.ts), its manifest and at most four image requests. Raster
 * marks become a 128 px square WebP; a small clean SVG is kept as SVG.
 * Writes apps/web/public/marks/ and src/data/organizationMarks.ts, keeping
 * that file's EXCLUDED_MARK_SITES (hand-edited after looking at the result).
 */
import {
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import sharp, { type Metadata, type Sharp } from "sharp";
import { z } from "zod";

import { bundledSnapshotFile } from "../src/data/bundledSnapshots";
import {
  EXCLUDED_MARK_SITES,
  type OrganizationMarkEntry,
} from "../src/data/organizationMarks";
import { isEmployerNameOptedOut } from "../src/jobs/employerOptOuts";
import { matchRobotsRule, parseRobotsTxt } from "../src/lib/http/robots";
import {
  isGenericPlatformIcon,
  pageIsOrganization,
  pickHomepageMarks,
  pickManifestIcons,
  type MarkCandidate,
} from "../src/organizations/markPicker";

const USER_AGENT = "BuffaloProjectsBot/1.0 (+https://buffaloprojects.com)";
const TIMEOUT_MS = 15_000;
const MAX_HTML_BYTES = 3 * 1024 * 1024;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_REQUESTS = 4;
const MAX_SVG_BYTES = 20 * 1024;
const OUTPUT_SIZE = 128;
const MIN_SOURCE_SIZE = 64;
const CONCURRENCY = 6;

const APP_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const DATA = join(APP_ROOT, "src", "data");
const MARKS_DIR = join(APP_ROOT, "public", "marks");
const MANIFEST_PATH = join(DATA, "organizationMarks.ts");

/**
 * Homepages for organizations whose listings we read only through a hiring
 * system, job board or event platform. Each is still checked against the
 * page's own title before its logo is taken. Company domains for 43North
 * portfolio employers come from the board's own records where it lists them.
 */
const WEBSITES = {
  "43North": "https://www.43north.org/",
  "ACV Auctions": "https://www.acvauctions.com/",
  Motive: "https://gomotive.com/",
  Jerry: "https://getjerry.com/",
  Centivo: "https://www.centivo.com/",
  FitzMark: "https://www.fitzmark.com/",
  Tapecon: "https://www.tapecon.com/",
  "Rich Products": "https://www.richs.com/",
  "E Source": "https://www.esource.com/",
  "Greenlight Networks": "https://www.greenlightnetworks.com/",
  "Hidden Level": "https://www.hiddenlevel.com/",
  FoodNerd: "https://www.foodnerd.com/",
  "Mean Guppy": "https://www.meanguppy.com/",
  Guidesly: "https://guidesly.com/",
  Viridi: "https://www.viridi.com/",
  GEICO: "https://www.geico.com/",
  "Ingram Micro": "https://www.ingrammicro.com/",
  "NBT Bank (formerly Evans Bank)": "https://www.nbtbank.com/",
  "Northwest Bank": "https://www.northwest.com/",
  "Roswell Park Comprehensive Cancer Center": "https://www.roswellpark.org/",
  "SUNY Erie Community College": "https://www.ecc.edu/",
  "Canisius University": "https://www.canisius.edu/",
  "WGRZ-TV / TEGNA": "https://www.wgrz.com/",
  "Seneca Buffalo Creek Casino / Seneca Gaming Corporation":
    "https://www.senecacasinos.com/",
  "University at Buffalo": "https://www.buffalo.edu/",
  "SUNY Buffalo State University": "https://suny.buffalostate.edu/",
  "Erie County Medical Center (ECMC)": "https://www.ecmc.edu/",
  "People Inc.": "https://www.people-inc.org/",
  "West Herr Automotive Group": "https://www.westherr.com/",
  "Buffalo and Erie County Public Library": "https://www.buffalolib.org/",
  "Buffalo & Erie County Public Library": "https://www.buffalolib.org/",
  "Buffalo Game Space": "https://buffalogamespace.com/",
  "Launch NY": "https://www.launchny.org/",
  TechBuffalo: "https://www.techbuffalo.org/",
  "Founder Institute / Startup Founder 101": "https://fi.co/",
  "Founder Institute": "https://fi.co/",
  "FuzeHub / NYSTAR": "https://fuzehub.com/",
  "InfoTech WNY": "https://www.infotechwny.org/",
  "Infosec 716": "https://infosec716.org/",
  "SCORE Western NY": "https://www.score.org/westernny",
  "Buffalo Niagara Partnership": "https://www.thepartnership.org/",
  BNMC: "https://www.bnmc.org/",
  "Serendipity Labs": "https://serendipitylabs.com/",
  "The Exchange at Beverly Gray": "https://www.beverlygrayexchange.org/",
  "Upstate Venture Connect": "https://www.upstatevc.org/",
  "United Way of Buffalo & Erie County": "https://www.uwbec.org/",
  "Kaleida Health": "https://www.kaleidahealth.org/",
  "Catholic Health": "https://www.chsbuffalo.org/",
  Calspan: "https://www.calspan.com/",
  CannonDesign: "https://www.cannondesign.com/",
  "Andersen Corporation": "https://www.andersenwindows.com/",
  "AT&T": "https://www.att.com/",
  Alkegen: "https://www.alkegen.com/",
  Audacy: "https://www.audacy.com/",
  "BJ's Wholesale Club": "https://www.bjs.com/",
  "Buffalo City Mission": "https://buffalocitymission.org/",
  "Buffalo Pumps (ITT)": "https://www.buffalopumps.com/",
  "CHA Consulting": "https://www.chacompanies.com/",
  "Christa Construction": "https://www.christa.com/",
  Elderwood: "https://www.elderwood.com/",
  "Extra Space Storage": "https://www.extraspace.com/",
  "Ferguson Electric": "https://www.fergusonelectric.com/",
  "Filtration Group": "https://www.filtrationgroup.com/",
  "Gateway Longview": "https://www.gateway-longview.org/",
  "General Motors (Tonawanda Propulsion and Lockport)": "https://www.gm.com/",
  "GTI Fabrication": "https://www.gtifab.com/",
  "Heritage Christian Services": "https://www.heritagechristianservices.org/",
  "HP Hood": "https://www.hood.com/",
  "Insomnia Cookies": "https://insomniacookies.com/",
  "New Directions Youth & Family Services": "https://www.newdirectionsyfs.org/",
  "Nexstar Media Group": "https://www.nexstar.tv/",
  "Perry's Ice Cream": "https://www.perrysicecream.com/",
  "Planned Parenthood of Central & Western New York":
    "https://www.plannedparenthood.org/planned-parenthood-central-western-new-york",
  Reworld: "https://www.reworldwaste.com/",
  "Rochester Regional Health": "https://www.rochesterregional.org/",
  "Ryder System": "https://www.ryder.com/",
  Saputo: "https://www.saputo.com/",
  "Southern Tier Brewing": "https://www.stbcbeer.com/",
  Takeform: "https://www.takeform.net/",
  "The J.M. Smucker Co.": "https://www.jmsmucker.com/",
  "Tronconi Segarra & Associates": "https://www.tsacpa.com/",
  "Vohra Physicians": "https://www.vohrawoundcare.com/",
  "Winland Foods": "https://www.winlandfoods.com/",
  "WKBW-TV / Scripps": "https://www.wkbw.com/",
  Xylem: "https://www.xylem.com/",
  "Advance Auto Parts": "https://shop.advanceautoparts.com/",
  "CVS Health": "https://www.cvshealth.com/",
  "Dollar Tree": "https://www.dollartree.com/",
  "Excellus BCBS": "https://www.excellusbcbs.com/",
  "Lowe's": "https://www.lowes.com/",
  "Family Dollar": "https://www.familydollar.com/",
  FedEx: "https://www.fedex.com/",
  "Great Lakes Cheese": "https://www.greatlakescheese.com/",
  "Northrop Grumman (Amherst)": "https://www.northropgrumman.com/",
  "O'Reilly Auto Parts": "https://www.oreillyauto.com/",
  "Panera Bread": "https://www.panerabread.com/",
  Petco: "https://www.petco.com/",
  Target: "https://www.target.com/",
  "Thermo Fisher Scientific": "https://www.thermofisher.com/",
  "Tops Friendly Markets": "https://www.topsmarkets.com/",
  "US Foods": "https://www.usfoods.com/",
  "Wegmans Food Markets": "https://www.wegmans.com/",
  "Highmark Health / Highmark Inc.": "https://www.highmarkhealth.org/",
  "Mattel / Fisher-Price": "https://www.mattel.com/",
  "Niagara Frontier Transportation Authority": "https://www.nfta.com/",
  "Erie County": "https://www3.erie.gov/",
  "Erie County Business Hub": "https://www3.erie.gov/businesshub/",
  GLORY: "https://www.glory-global.com/",
  "Confidence Management Solutions": "https://www.confidencems.com/",
} as const satisfies Readonly<Record<string, string>>;
const HOMEPAGE_BY_NAME = new Map<string, string>(Object.entries(WEBSITES));
const EXCLUDED = new Map<string, string>(Object.entries(EXCLUDED_MARK_SITES));

// Hosts that list other people's openings or events; never an
// organization's own homepage.
const NOT_OWN_SITE =
  /(?:myworkday(?:jobs|site)?|icims|greenhouse|lever|ashbyhq|paylocity|adp|dayforcehcm|crelate|pinpointhq|recruitfront|statejobs|meetup|eventbrite|luma|lu\.ma|devpost|libcal|starchapter|linkedin|facebook|instagram|google|youtube|zoom|gem|appone|isolvedhire|ultipro|ukg|taleo|smartrecruiters|jobvite)\./u;

function registrableOrigin(url: string): string | null {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (NOT_OWN_SITE.test(`${host}.`)) {
    return null;
  }
  const labels = host.split(".");
  const keep =
    labels.length > 2 &&
    ["co", "com", "org", "gov", "edu", "ny"].includes(labels.at(-2) ?? "")
      ? 3
      : 2;
  return `https://${labels.slice(-keep).join(".")}/`;
}

interface Organization {
  readonly name: string;
  readonly homepages: Set<string>;
}

const SourceSchema = z.object({
  organization: z.string().optional(),
  sourceUrl: z.string().optional(),
});
const SourceDefinitionsSchema = z.array(
  z.object({
    source: SourceSchema,
    collector: z.object({ siteUrl: z.string().optional() }).optional(),
  }),
);
const JobsSnapshotSchema = z.object({
  jobs: z.array(
    z.object({
      employer: z.string().nullish(),
      source: SourceSchema.nullish(),
    }),
  ),
});
const CatalogSchema = z.object({
  organizations: z.array(z.object({ name: z.string() })),
});
const EventsSchema = z.object({
  records: z.array(
    z.object({ host: z.string().nullish(), sourceUrl: z.string().nullish() }),
  ),
});

function readJson<T>(path: string, schema: z.ZodType<T>): T {
  return schema.parse(JSON.parse(readFileSync(path, "utf8")));
}

/** Every organization we list, with homepages from what we already hold. */
function listOrganizations(): Organization[] {
  const byName = new Map<string, Organization>();
  const add = (name: string | null | undefined, url?: string | null) => {
    const trimmed = name?.trim();
    if (!trimmed || isEmployerNameOptedOut(trimmed)) {
      return;
    }
    const organization = byName.get(trimmed) ?? {
      name: trimmed,
      homepages: new Set<string>(),
    };
    byName.set(trimmed, organization);
    const origin = url ? registrableOrigin(url) : null;
    if (origin) {
      organization.homepages.add(origin);
    }
  };

  for (const definition of readJson(
    join(APP_ROOT, "src", "jobs", "sourceDefinitions.json"),
    SourceDefinitionsSchema,
  )) {
    add(definition.source.organization, definition.source.sourceUrl);
    add(definition.source.organization, definition.collector?.siteUrl);
  }
  for (const job of readJson(
    join(APP_ROOT, bundledSnapshotFile("jobs")),
    JobsSnapshotSchema,
  ).jobs) {
    // A source's own pages speak for the organization that runs it only.
    add(
      job.employer,
      job.source?.organization === job.employer ? job.source?.sourceUrl : null,
    );
  }
  for (const organization of readJson(
    join(DATA, "job-organizations-snapshot.json"),
    CatalogSchema,
  ).organizations) {
    add(organization.name);
  }
  for (const event of readJson(
    join(APP_ROOT, bundledSnapshotFile("events")),
    EventsSchema,
  ).records) {
    // "43North and KAV" or "Startup Grind / BNMC" co-host an event; neither
    // partner's logo is that pairing's. Only a homepage named in WEBSITES.
    const shared =
      /\s(?:\/|and)\s/u.test(event.host ?? "") &&
      !HOMEPAGE_BY_NAME.has(event.host ?? "");
    if (!shared) {
      add(event.host, event.sourceUrl);
    }
  }
  return [...byName.values()];
}

async function request(url: string, accept: string): Promise<Response> {
  return fetch(url, {
    headers: { "user-agent": USER_AGENT, accept },
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

async function body(response: Response, limit: number): Promise<Buffer> {
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (declared > limit) {
    throw new Error(`larger than ${limit} bytes`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.byteLength > limit) {
    throw new Error(`larger than ${limit} bytes`);
  }
  return bytes;
}

const robotsByOrigin = new Map<
  string,
  Promise<ReturnType<typeof parseRobotsTxt> | "blocked">
>();

/** robots.txt once per origin; an unreadable file (5xx, timeout) blocks. */
async function allowed(url: string): Promise<boolean> {
  const { origin, pathname, search } = new URL(url);
  let groups = robotsByOrigin.get(origin);
  if (!groups) {
    groups = (async () => {
      try {
        const response = await request(`${origin}/robots.txt`, "text/plain");
        if (
          response.status >= 400 &&
          response.status < 500 &&
          response.status !== 429
        ) {
          return [];
        }
        if (!response.ok) {
          return "blocked" as const;
        }
        return parseRobotsTxt(
          (await body(response, 512 * 1024)).toString("utf8"),
        );
      } catch {
        return "blocked" as const;
      }
    })();
    robotsByOrigin.set(origin, groups);
  }
  const rules = await groups;
  if (rules === "blocked") {
    return false;
  }
  return (
    matchRobotsRule(rules, USER_AGENT, `${pathname}${search}`).rule
      ?.directive !== "disallow"
  );
}

type Outcome =
  | {
      readonly ok: true;
      readonly file: string;
      readonly kind: MarkCandidate["kind"];
      readonly sourceUrl: string;
      readonly imageUrl: string;
      readonly wide: boolean;
      /** Who the homepage says it is, checked against each name using it. */
      readonly identity: readonly string[];
    }
  | { readonly ok: false; readonly reason: string };

interface Prepared {
  readonly bytes: Buffer;
  readonly extension: "svg" | "webp";
  readonly wide: boolean;
}

interface Refused {
  readonly refused: string;
}

const UNSAFE_SVG =
  /<script|<foreignObject|\son[a-z]+\s*=|javascript:|(?:xlink:)?href\s*=\s*["']\s*(?:https?:|\/\/|data:text)/iu;

function svgAspect(svg: string): number | null {
  const viewBox =
    /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/iu.exec(
      svg,
    );
  if (viewBox) {
    return Number(viewBox[1]) / Number(viewBox[2]);
  }
  const width = /\swidth\s*=\s*["']([\d.]+)/iu.exec(svg);
  const height = /\sheight\s*=\s*["']([\d.]+)/iu.exec(svg);
  return width && height ? Number(width[1]) / Number(height[1]) : null;
}

/** Blank, invisible on the light well, or a photograph: not a usable mark. */
async function rejectRaster(image: Sharp): Promise<string | null> {
  const { data, info } = await image
    .clone()
    .resize(64, 64, { fit: "inside" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let visible = 0;
  let light = 0;
  const colors = new Set<number>();
  for (let index = 0; index < data.length; index += info.channels) {
    const alpha = data[index + 3]!;
    if (alpha < 32) {
      continue;
    }
    visible += 1;
    const [red, green, blue] = [
      data[index]!,
      data[index + 1]!,
      data[index + 2]!,
    ];
    if (red > 235 && green > 235 && blue > 235) {
      light += 1;
    }
    colors.add(((red >> 4) << 8) | ((green >> 4) << 4) | (blue >> 4));
  }
  const pixels = info.width * info.height;
  // One flat color filling the frame is an empty tile; one color with a
  // cut-out shape (a silhouette) is a logo.
  if (
    visible < pixels * 0.03 ||
    (colors.size <= 1 && visible > pixels * 0.97)
  ) {
    return "blank";
  }
  if (light > visible * 0.97) {
    return "white on transparent";
  }
  // A logo uses a handful of flat colors; a photograph uses hundreds of
  // quantized ones across the whole frame.
  if (colors.size > 900) {
    return "photo";
  }
  return null;
}

async function prepare(
  bytes: Buffer,
  contentType: string,
  url: string,
): Promise<Prepared | Refused> {
  const text = bytes.subarray(0, 512).toString("utf8");
  const isSvg =
    /svg/iu.test(contentType) ||
    /\.svg(?:$|[?#])/iu.test(url) ||
    /<svg[\s>]/iu.test(text);
  if (isSvg) {
    const svg = bytes.toString("utf8");
    const aspect = svgAspect(svg);
    if (
      bytes.byteLength <= MAX_SVG_BYTES &&
      !UNSAFE_SVG.test(svg) &&
      aspect !== null
    ) {
      return { bytes, extension: "svg", wide: aspect > 2 };
    }
    // Too large or not clean: draw it once and keep only the pixels.
  }
  let image: Sharp;
  let metadata: Metadata;
  try {
    image = sharp(bytes, {
      density: isSvg ? 300 : 72,
      limitInputPixels: 40_000_000,
    });
    metadata = await image.metadata();
  } catch {
    return { refused: "not an image" };
  }
  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  if (!isSvg && Math.max(width, height) < MIN_SOURCE_SIZE) {
    return { refused: `too small (${width}x${height})` };
  }
  // A JPEG that is not square is a share image or a banner photo; logos
  // ship as SVG or PNG, and a JPEG icon is square.
  const aspect = width / Math.max(height, 1);
  if (metadata.format === "jpeg" && (aspect < 0.8 || aspect > 1.25)) {
    return { refused: "photo" };
  }
  const trimmed = sharp(await image.clone().png().toBuffer()).trim({
    threshold: 8,
  });
  const { data, info } = await trimmed
    .png()
    .toBuffer({ resolveWithObject: true });
  const square = sharp(data).resize(OUTPUT_SIZE, OUTPUT_SIZE, {
    fit: "contain",
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  });
  const rejected = await rejectRaster(sharp(data));
  if (rejected) {
    return { refused: rejected };
  }
  return {
    bytes: await square
      .webp({ quality: 90, alphaQuality: 100, effort: 6 })
      .toBuffer(),
    extension: "webp",
    wide: info.width / Math.max(info.height, 1) > 2,
  };
}

function siteSlug(homepage: string): string {
  return new URL(homepage).hostname
    .replace(/^www\d?\./u, "")
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-|-$/gu, "");
}

async function fetchMark(homepage: string): Promise<Outcome> {
  if (!(await allowed(homepage))) {
    return { ok: false, reason: "robots.txt" };
  }
  let response: Response;
  try {
    response = await request(homepage, "text/html,application/xhtml+xml");
  } catch (error) {
    return {
      ok: false,
      reason: `homepage: ${error instanceof Error ? error.message : "failed"}`,
    };
  }
  if (!response.ok) {
    return { ok: false, reason: `homepage: HTTP ${response.status}` };
  }
  const pageUrl = response.url || homepage;
  if (isGenericPlatformIcon(pageUrl) || !registrableOrigin(pageUrl)) {
    return { ok: false, reason: `homepage moved to a platform (${pageUrl})` };
  }
  const html = (await body(response, MAX_HTML_BYTES)).toString("utf8");
  const page = pickHomepageMarks(html, pageUrl);
  const candidates = [...page.candidates];
  if (page.manifestUrl && (await allowed(page.manifestUrl))) {
    try {
      const manifest = await request(
        page.manifestUrl,
        "application/manifest+json,application/json",
      );
      if (manifest.ok) {
        candidates.push(
          ...pickManifestIcons(
            (await body(manifest, 256 * 1024)).toString("utf8"),
            manifest.url || page.manifestUrl,
          ),
        );
      }
    } catch {
      // No readable manifest: the page's own tags still count.
    }
  }
  candidates.push(...page.fallbacks);
  if (!candidates.length) {
    return { ok: false, reason: "declares no logo or large icon" };
  }

  const slug = siteSlug(pageUrl);
  let wideFallback: { prepared: Prepared; candidate: MarkCandidate } | null =
    null;
  const reasons: string[] = [];
  let requests = 0;
  for (const candidate of candidates) {
    if (requests >= MAX_IMAGE_REQUESTS) {
      break;
    }
    if (!(await allowed(candidate.url))) {
      reasons.push(`${candidate.kind}: robots.txt`);
      continue;
    }
    requests += 1;
    try {
      const image = await request(
        candidate.url,
        "image/svg+xml,image/png,image/webp,image/*",
      );
      if (!image.ok) {
        reasons.push(`${candidate.kind}: HTTP ${image.status}`);
        continue;
      }
      const prepared = await prepare(
        await body(image, MAX_IMAGE_BYTES),
        image.headers.get("content-type") ?? "",
        candidate.url,
      );
      if ("refused" in prepared) {
        reasons.push(`${candidate.kind}: ${prepared.refused}`);
        continue;
      }
      // A wordmark wider than 2:1 is unreadable in a 24 px square; a square
      // icon the site also offers wins over it.
      if (prepared.wide) {
        wideFallback ??= { prepared, candidate };
        continue;
      }
      return write(slug, prepared, candidate, pageUrl, page.identity);
    } catch (error) {
      reasons.push(
        `${candidate.kind}: ${error instanceof Error ? error.message : "failed"}`,
      );
    }
  }
  if (wideFallback) {
    return write(
      slug,
      wideFallback.prepared,
      wideFallback.candidate,
      pageUrl,
      page.identity,
    );
  }
  return { ok: false, reason: reasons.join("; ") || "no usable candidate" };
}

function write(
  slug: string,
  prepared: Prepared,
  candidate: MarkCandidate,
  pageUrl: string,
  identity: readonly string[],
): Outcome {
  const file = `${slug}.${prepared.extension}`;
  writeFileSync(join(MARKS_DIR, file), prepared.bytes);
  return {
    ok: true,
    file,
    kind: candidate.kind,
    sourceUrl: pageUrl,
    imageUrl: candidate.url,
    wide: prepared.wide,
    identity,
  };
}

async function main() {
  mkdirSync(MARKS_DIR, { recursive: true });
  for (const file of readdirSync(MARKS_DIR)) {
    rmSync(join(MARKS_DIR, file));
  }
  const organizations = listOrganizations();
  const jobs: { name: string; homepage: string }[] = [];
  for (const organization of organizations) {
    // A hand-picked homepage wins over one read off a source page.
    const homepage =
      HOMEPAGE_BY_NAME.get(organization.name) ?? [...organization.homepages][0];
    if (homepage) {
      jobs.push({ name: organization.name, homepage });
    }
  }
  const fetchedAt = new Date().toISOString().slice(0, 10);
  const bySite = new Map<string, Promise<Outcome>>();
  const marks = new Map<string, OrganizationMarkEntry>();
  const misses: string[] = [];
  let next = 0;
  async function worker() {
    while (next < jobs.length) {
      const job = jobs[next++]!;
      const site = siteSlug(job.homepage);
      if (EXCLUDED.has(site)) {
        misses.push(`${job.name}: excluded (${EXCLUDED.get(site)})`);
        continue;
      }
      // One fetch per site; each organization using it must match the page.
      if (!bySite.has(site)) {
        bySite.set(site, fetchMark(job.homepage));
      }
      const outcome = await bySite.get(site)!;
      if (
        outcome.ok &&
        !pageIsOrganization(
          job.name,
          outcome.identity,
          new URL(outcome.sourceUrl).hostname,
        )
      ) {
        misses.push(
          `${job.name}: page is not theirs ${JSON.stringify(outcome.identity.slice(0, 2))}`,
        );
      } else if (
        outcome.ok &&
        !EXCLUDED.has(outcome.file.replace(/\.[a-z]+$/u, ""))
      ) {
        marks.set(job.name, {
          file: `/marks/${outcome.file}`,
          sourceUrl: outcome.sourceUrl,
          imageUrl: outcome.imageUrl,
          kind: outcome.kind,
          fetchedAt,
        });
        console.log(
          `ok    ${job.name} <- ${outcome.imageUrl}${outcome.wide ? " (wide)" : ""}`,
        );
      } else {
        misses.push(`${job.name}: ${outcome.ok ? "excluded" : outcome.reason}`);
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  for (const miss of misses.sort()) {
    console.log(`miss  ${miss}`);
  }
  const used = new Set(
    [...marks.values()].map((mark) => mark.file.replace("/marks/", "")),
  );
  for (const file of readdirSync(MARKS_DIR)) {
    if (!used.has(file)) {
      rmSync(join(MARKS_DIR, file));
    }
  }
  writeManifest(marks);
  console.log(
    `${marks.size} marks for ${jobs.length} organizations with a homepage (${organizations.length} listed)`,
  );
}

function writeManifest(marks: ReadonlyMap<string, OrganizationMarkEntry>) {
  const sorted = Object.fromEntries(
    [...marks].sort(([a], [b]) => a.localeCompare(b)),
  );
  const excluded = Object.fromEntries(
    Object.entries(EXCLUDED_MARK_SITES).sort(([a], [b]) => a.localeCompare(b)),
  );
  writeFileSync(
    MANIFEST_PATH,
    `// Written by apps/web/scripts/fetch-organization-marks.ts. Edit only
// EXCLUDED_MARK_SITES by hand; a rerun keeps it and drops those sites.

export type OrganizationMarkKind =
  | "jsonld-logo"
  | "apple-touch-icon"
  | "svg-icon"
  | "large-icon"
  | "manifest-icon"
  | "page-logo";

export interface OrganizationMarkEntry {
  /** Our own path to the cached file, under public/marks/. */
  readonly file: string;
  /** The organization's homepage the mark was declared on. */
  readonly sourceUrl: string;
  /** The image as the homepage linked it. */
  readonly imageUrl: string;
  readonly kind: OrganizationMarkKind;
  readonly fetchedAt: string;
}

/** Sites whose mark was looked at and refused, by file slug, with why. */
export const EXCLUDED_MARK_SITES = ${JSON.stringify(excluded, null, 2)} as const satisfies Readonly<Record<string, string>>;

/** Each organization's mark, by the name we list it under. */
export const ORGANIZATION_MARKS = ${JSON.stringify(sorted, null, 2)} as const satisfies Readonly<Record<string, OrganizationMarkEntry>>;
`,
  );
}

await main();
