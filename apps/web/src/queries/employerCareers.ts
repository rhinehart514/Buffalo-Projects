import { defineQueryProjection } from "@buffalo/projection-contracts";

import type { BuffaloNowJob, BuffaloNowProjection } from "./buffaloNow";
import {
  getJobCollectionProjection,
  type JobCollectionProjection,
} from "./jobCollections";

import { possessive } from "@/jobs/listingTrust";
import { isPlausiblePay } from "@/jobs/payPlausibility";
import { TITLE_LIMIT } from "@/lib/searchSnippet";
import { formatBuffaloDate } from "@/time/buffaloDate";

/**
 * What an employer's careers page and its employer-by-town pages say about
 * hiring: how many openings, where, which schedules, what the employer posts
 * for pay, and where to apply. Every answer is counted from the current
 * listings; nothing is estimated.
 */

/** Same floor as the employer, town and sector collections. */
export const MIN_INDEXABLE_EMPLOYER_LOCATION_JOBS = 3;

/** Google's description cut, as `metaDescription` applies it. */
const DESCRIPTION_LENGTH = 160;

function slugFromPath(path: string): string {
  return path.split("/").at(-1) ?? path;
}

function plural(count: number, word: string, many = `${word}s`): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? word : many}`;
}

export function employerLocationPath(
  employerSlug: string,
  locationSlug: string,
): string {
  return `/jobs/employer/${employerSlug}/${locationSlug}`;
}

/** "Amherst, NY" when nearly every opening there says New York, as searchers type it. */
export function placeName(
  city: string,
  jobs: readonly BuffaloNowJob[],
): string {
  const inNewYork = jobs.filter((job) =>
    /,\s*(?:NY|New York)\b/u.test(job.location ?? ""),
  ).length;
  return jobs.length > 0 && inNewYork / jobs.length >= 0.9
    ? `${city}, NY`
    : city;
}

export interface EmployerTown {
  readonly slug: string;
  readonly label: string;
  readonly count: number;
  /** The town's own jobs page. */
  readonly townPath: string;
  /** This employer's page for the town, when one is indexable. */
  readonly employerTownPath: string | null;
}

/** Towns in the published locations, most openings first. */
export function employerTowns(
  employerSlug: string,
  jobs: readonly BuffaloNowJob[],
): readonly EmployerTown[] {
  const towns = new Map<
    string,
    { label: string; path: string; count: number }
  >();
  for (const job of jobs) {
    if (!job.locationPath || !job.city) {
      continue;
    }
    const slug = slugFromPath(job.locationPath);
    const current = towns.get(slug);
    if (current) {
      current.count += 1;
    } else {
      towns.set(slug, { label: job.city, path: job.locationPath, count: 1 });
    }
  }
  return [...towns.entries()]
    .map(([slug, town]) => ({
      slug,
      label: town.label,
      count: town.count,
      townPath: town.path,
      employerTownPath: isIndexableEmployerTown(town.count, jobs.length)
        ? employerLocationPath(employerSlug, slug)
        : null,
    }))
    .sort(
      (left, right) =>
        right.count - left.count || left.label.localeCompare(right.label),
    );
}

/**
 * A town page stands alone with enough openings, and only while it differs
 * from the employer page: a town holding over 90% of the employer's openings
 * would repeat that page nearly word for word.
 */
export const MAX_EMPLOYER_TOWN_SHARE = 0.9;

function isIndexableEmployerTown(
  count: number,
  employerTotal: number,
): boolean {
  return (
    count >= MIN_INDEXABLE_EMPLOYER_LOCATION_JOBS &&
    count <= employerTotal * MAX_EMPLOYER_TOWN_SHARE
  );
}

export interface EmployerLocationCollection {
  readonly employer: JobCollectionProjection;
  readonly projection: JobCollectionProjection;
  readonly town: {
    readonly slug: string;
    readonly label: string;
    readonly place: string;
  };
}

/** One employer's openings in one town, shaped like any other collection. */
export function getEmployerLocationCollection(
  employerSlug: string,
  locationSlug: string,
  buffaloNow: BuffaloNowProjection,
): EmployerLocationCollection | null {
  const employer = getJobCollectionProjection(
    "employer",
    employerSlug,
    buffaloNow,
  );
  if (!employer) {
    return null;
  }
  const jobs = employer.data.jobs.filter(
    (job) =>
      job.locationPath && slugFromPath(job.locationPath) === locationSlug,
  );
  const city = jobs.find((job) => job.city)?.city;
  if (!jobs.length || !city) {
    return null;
  }
  const scoped = getJobCollectionProjection("employer", employerSlug, {
    ...buffaloNow,
    data: { ...buffaloNow.data, jobs },
  });
  if (!scoped) {
    return null;
  }
  const projection = defineQueryProjection({
    ...scoped,
    data: {
      ...scoped.data,
      collection: {
        ...scoped.data.collection,
        indexable: isIndexableEmployerTown(
          jobs.length,
          employer.data.jobs.length,
        ),
      },
    },
  });
  return {
    employer,
    projection,
    town: { slug: locationSlug, label: city, place: placeName(city, jobs) },
  };
}

export interface EmployerLocationPage {
  readonly employer: string;
  readonly location: string;
  readonly count: number;
  readonly indexable: boolean;
}

/** Every employer-by-town page; the sitemap keeps the indexable ones. */
export function listEmployerLocationPages(
  buffaloNow: BuffaloNowProjection,
): readonly EmployerLocationPage[] {
  const byEmployer = new Map<string, BuffaloNowJob[]>();
  for (const job of buffaloNow.data.jobs) {
    const slug = slugFromPath(job.employerPath);
    byEmployer.set(slug, [...(byEmployer.get(slug) ?? []), job]);
  }
  return [...byEmployer.entries()].flatMap(([employer, jobs]) =>
    employerTowns(employer, jobs).map((town) => ({
      employer,
      location: town.slug,
      count: town.count,
      indexable: town.employerTownPath !== null,
    })),
  );
}

// --- Stores and branches -------------------------------------------------

export interface Store {
  readonly key: string;
  readonly label: string;
}

/** "Store #32", "Store Associate #224 Maple Road", "Fuel Associate #057 Aurora St. Xpress". */
const STORE_NUMBER = /\b(?:Store|Associate)\s*#\s*0*(\d{1,4})\b/iu;
/** "Store Associate #224 Maple Road": the one title form that names the store. */
const NAMED_STORE = /^(?:Store|Fuel) Associate\s*#\s*0*(\d{1,4})\s+(.+)$/iu;
/** "Teller - Fountain Plaza Branch". */
const NAMED_BRANCH = /[-–—]\s*([A-Z][\w .'’/&]*?)\s+Branch\s*$/u;
/**
 * Wegmans' application system files each opening under its store
 * ("…/Wegmans/job/Transit-Road/…"). Other Workday employers use that slot
 * for a city, a building or "Hybrid-Career", so only this one is read.
 */
const WEGMANS_STORE_URL =
  /^https:\/\/wegmans\.wd1\.myworkdayjobs\.com\/(?:[a-z]{2}-[A-Z]{2}\/)?Wegmans\/job\/([A-Za-z][A-Za-z-]*)\//u;

function storeNames(
  jobs: readonly BuffaloNowJob[],
): ReadonlyMap<string, string> {
  const names = new Map<string, string>();
  for (const job of jobs) {
    const match = NAMED_STORE.exec(job.title.trim());
    if (match?.[1] && match[2] && !names.has(match[1])) {
      names.set(match[1], match[2].replace(/\s+/gu, " ").trim());
    }
  }
  return names;
}

/** The store or branch a listing names, read from its title or application link. */
export function storeOf(
  job: BuffaloNowJob,
  names: ReadonlyMap<string, string> = new Map(),
): Store | null {
  const number = STORE_NUMBER.exec(job.title)?.[1];
  if (number) {
    const name = names.get(number);
    return {
      key: `store-${number}`,
      label: name ? `Store #${number} ${name}` : `Store #${number}`,
    };
  }
  const branch = NAMED_BRANCH.exec(job.title.trim())?.[1];
  if (branch) {
    return { key: `branch-${branch.toLowerCase()}`, label: `${branch} Branch` };
  }
  const segment = job.applicationUrl
    ? WEGMANS_STORE_URL.exec(job.applicationUrl)?.[1]
    : undefined;
  if (segment) {
    return {
      key: `store-${segment.toLowerCase()}`,
      label: segment.replace(/-+/gu, " "),
    };
  }
  return null;
}

export interface StoreGroup {
  readonly key: string;
  readonly label: string;
  readonly town: string | null;
  readonly jobs: readonly BuffaloNowJob[];
}

export interface StoreBreakdown {
  readonly stores: readonly StoreGroup[];
  /** Openings that name no store: offices, warehouses, district roles. */
  readonly unassigned: number;
}

/**
 * Openings grouped by the store or branch they name. Null unless at least
 * two stores are named, so single-site employers show no empty section.
 * Each store is filed under the town where most of its openings are listed
 * (the name map comes from every listing, so a town page still names stores).
 */
export function storeBreakdown(
  jobs: readonly BuffaloNowJob[],
  allEmployerJobs: readonly BuffaloNowJob[] = jobs,
): StoreBreakdown | null {
  const names = storeNames(allEmployerJobs);
  const groups = new Map<string, { label: string; jobs: BuffaloNowJob[] }>();
  let unassigned = 0;
  for (const job of jobs) {
    const store = storeOf(job, names);
    if (!store) {
      unassigned += 1;
      continue;
    }
    const current = groups.get(store.key);
    if (current) {
      current.jobs.push(job);
    } else {
      groups.set(store.key, { label: store.label, jobs: [job] });
    }
  }
  if (groups.size < 2) {
    return null;
  }
  const stores = [...groups.entries()]
    .map(([key, group]) => ({
      key,
      label: group.label,
      town: mostCommon(group.jobs.map((job) => job.city)),
      jobs: [...group.jobs].sort((left, right) =>
        left.title.localeCompare(right.title),
      ),
    }))
    .sort(
      (left, right) =>
        right.jobs.length - left.jobs.length ||
        left.label.localeCompare(right.label, "en-US", { numeric: true }),
    );
  return { stores, unassigned };
}

function mostCommon(values: readonly (string | null)[]): string | null {
  const counts = new Map<string, number>();
  for (const value of values) {
    if (value) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return (
    [...counts.entries()].sort((left, right) => right[1] - left[1])[0]?.[0] ??
    null
  );
}

// --- Pay ------------------------------------------------------------------

/** "$16.00 an hour", "$69,000–$105,000 a year": pay as the employer posted it, formatted. */
const POSTED_RATE =
  /^\$([\d,]+(?:\.\d+)?)(?:\s*[–-]\s*\$([\d,]+(?:\.\d+)?))?\s+(?:an?|per)\s+(hour|year)$/u;

export interface PostedPayRange {
  readonly period: "hour" | "year";
  readonly min: number;
  readonly max: number;
  readonly listings: number;
}

/**
 * The lowest and highest pay the employer posts, per period. Reads only the
 * employer's own posted pay (job.pay); listings without pay, pay in the
 * employer's wording ("per course") and implausible amounts are left out.
 */
export function postedPayRanges(
  jobs: readonly BuffaloNowJob[],
): readonly PostedPayRange[] {
  const ranges = new Map<
    "hour" | "year",
    { min: number; max: number; listings: number }
  >();
  for (const job of jobs) {
    const match = job.pay ? POSTED_RATE.exec(job.pay.trim()) : null;
    if (!match?.[1] || !match[3]) {
      continue;
    }
    const period = match[3] === "hour" ? "hour" : "year";
    const low = Number(match[1].replaceAll(",", ""));
    const high = match[2] ? Number(match[2].replaceAll(",", "")) : low;
    if (!isPlausiblePay(low, high, period)) {
      continue;
    }
    const current = ranges.get(period);
    ranges.set(period, {
      min: Math.min(current?.min ?? low, low),
      max: Math.max(current?.max ?? high, high),
      listings: (current?.listings ?? 0) + 1,
    });
  }
  return (["hour", "year"] as const).flatMap((period) => {
    const range = ranges.get(period);
    return range ? [{ period, ...range }] : [];
  });
}

const HOURLY = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
});
const YEARLY = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatPayRange(range: PostedPayRange): string {
  const money = range.period === "hour" ? HOURLY : YEARLY;
  const amount =
    range.min === range.max
      ? money.format(range.min)
      : `${money.format(range.min)}–${money.format(range.max)}`;
  return `${amount} ${range.period === "hour" ? "an hour" : "a year"}`;
}

// --- Applying --------------------------------------------------------------

export interface ApplyRoute {
  /** The employer's own careers page, when every listing came from it. */
  readonly careersUrl: string | null;
  /** Where the apply links lead ("careers.northeastgrocery.com"). */
  readonly applicationHost: string | null;
  /** The job board the listings were found through, when not the employer's own. */
  readonly foundThrough: string | null;
}

function hostOf(url: string | null): string | null {
  if (!url) {
    return null;
  }
  try {
    return new URL(url).hostname.replace(/^www\./u, "");
  } catch {
    return null;
  }
}

export function applyRoute(
  employer: string,
  jobs: readonly BuffaloNowJob[],
): ApplyRoute {
  const ownSource =
    jobs.length > 0 && jobs.every((job) => job.sourceName === employer);
  const sourceUrls = new Set(jobs.map((job) => job.sourceUrl));
  const careersUrl =
    ownSource && sourceUrls.size === 1 ? ([...sourceUrls][0] ?? null) : null;
  const foundThrough = ownSource
    ? null
    : mostCommon(
        jobs.map((job) =>
          job.sourceName === employer ? null : job.sourceName,
        ),
      );
  return {
    careersUrl,
    applicationHost: mostCommon(jobs.map((job) => hostOf(job.applicationUrl))),
    foundThrough,
  };
}

export function careersHost(route: ApplyRoute): string | null {
  return hostOf(route.careersUrl);
}

// --- Words on the page -----------------------------------------------------

function fits(title: string): boolean {
  return title.length <= TITLE_LIMIT;
}

/** "Tops Friendly Markets Careers: 80 Jobs in Buffalo & WNY", shortened to fit. */
export function employerCareersTitle(employer: string, count: number): string {
  const jobs = plural(count, "Job");
  return (
    [
      `${employer} Careers: ${jobs} in Buffalo & WNY`,
      `${employer} Careers: ${jobs} in WNY`,
      `${employer} Careers: ${jobs}`,
      `${employer} Careers`,
      `${employer} Jobs`,
    ].find(fits) ?? employer
  );
}

/** "Tops Friendly Markets Jobs in Amherst, NY: 7 openings", shortened to fit. */
export function employerLocationTitle(
  employer: string,
  place: string,
  town: string,
  count: number,
): string {
  const openings = plural(count, "opening");
  return (
    [
      `${employer} Jobs in ${place}: ${openings}`,
      `${employer} Jobs in ${town}: ${openings}`,
      `${employer} Jobs in ${place}`,
      `${employer} Jobs in ${town}`,
    ].find(fits) ?? `${employer} Jobs`
  );
}

/** "11 full-time and 45 part-time" from each source's employment type, never a guess. */
export function scheduleSplit(
  jobs: readonly BuffaloNowJob[],
  { unstated: sayUnstated = true }: { unstated?: boolean } = {},
): string | null {
  const fullTime = jobs.filter(
    (job) => job.employmentType === "full_time",
  ).length;
  const partTime = jobs.filter(
    (job) => job.employmentType === "part_time",
  ).length;
  if (fullTime === jobs.length) {
    return "all full-time";
  }
  if (partTime === jobs.length) {
    return "all part-time";
  }
  if (!fullTime && !partTime) {
    return null;
  }
  const stated = [
    fullTime ? `${fullTime.toLocaleString("en-US")} full-time` : null,
    partTime ? `${partTime.toLocaleString("en-US")} part-time` : null,
  ].filter(Boolean);
  const unstated = jobs.length - fullTime - partTime;
  return `${stated.join(" and ")}${sayUnstated && unstated ? `; ${unstated.toLocaleString("en-US")} don't say` : ""}`;
}

function townList(towns: readonly EmployerTown[], shown = 5): string {
  const named = towns
    .slice(0, shown)
    .map((town) => `${town.label} (${town.count})`);
  const rest = towns.length - named.length;
  const list =
    named.length <= 1
      ? named.join("")
      : `${named.slice(0, -1).join(", ")}${rest ? ", " : " and "}${named.at(-1)}`;
  return rest ? `${list} and ${plural(rest, "more town")}` : list;
}

export interface HiringAnswer {
  readonly question: string;
  readonly answer: string;
}

export interface EmployerHiringFacts {
  readonly employer: string;
  readonly count: number;
  readonly towns: readonly EmployerTown[];
  readonly schedule: string | null;
  /** The schedule split without the openings that don't say, for snippets. */
  readonly scheduleShort: string | null;
  /** Openings whose published location names no town. */
  readonly withoutTown: number;
  readonly pay: readonly PostedPayRange[];
  readonly payListings: number;
  readonly apply: ApplyRoute;
  readonly latestCheck: string | null;
}

export function employerHiringFacts(
  employerSlug: string,
  projection: JobCollectionProjection,
): EmployerHiringFacts {
  const { collection, jobs, facts } = projection.data;
  const pay = postedPayRanges(jobs);
  return {
    employer: collection.label,
    count: jobs.length,
    towns: employerTowns(employerSlug, jobs),
    schedule: scheduleSplit(jobs),
    scheduleShort: scheduleSplit(jobs, { unstated: false }),
    withoutTown: jobs.filter((job) => !job.locationPath || !job.city).length,
    pay,
    payListings: facts.listingsWithPay,
    apply: applyRoute(collection.label, jobs),
    latestCheck: facts.latestCheck,
  };
}

/**
 * The questions searchers ask about an employer, answered from the current
 * listings. The page shows these exact words, and FAQ structured data repeats
 * them, so the two cannot disagree.
 */
export function hiringAnswers(
  facts: EmployerHiringFacts,
  place: string | null = null,
): readonly HiringAnswer[] {
  const where = place ?? "Buffalo and Western New York";
  const checked = facts.latestCheck
    ? ` Last checked ${formatBuffaloDate(facts.latestCheck)}.`
    : "";
  const answers: HiringAnswer[] = [
    {
      question: place
        ? `Is ${facts.employer} hiring in ${place}?`
        : `Is ${facts.employer} hiring?`,
      answer: `Yes. Buffalo Projects shows ${plural(facts.count, "current opening")} at ${facts.employer} in ${where}${facts.schedule ? `: ${facts.schedule}` : ""}.${checked}`,
    },
  ];
  if (!place && facts.towns.length) {
    answers.push({
      question: `Where are the ${facts.employer} openings?`,
      answer: `${
        facts.towns.length === 1 && !facts.withoutTown
          ? `All in ${facts.towns[0]!.label}.`
          : `${townList(facts.towns)}.`
      }${facts.withoutTown ? ` ${plural(facts.withoutTown, "more opening names", "more openings name")} no town.` : ""}`,
    });
  }
  if (facts.pay.length) {
    const ranges = facts.pay.map(
      (range) =>
        `${range.period === "hour" ? "hourly roles" : "salaried roles"} ${formatPayRange(range)}`,
    );
    answers.push({
      question: `How much does ${facts.employer} pay${place ? ` in ${place}` : ""}?`,
      answer: `${facts.employer} posts pay on ${facts.payListings.toLocaleString("en-US")} of ${plural(facts.count, "listing")}: ${ranges.join("; ")}. Pay shown is the employer's own posted range, never an estimate.`,
    });
  }
  const { careersUrl, applicationHost, foundThrough } = facts.apply;
  const host = careersHost(facts.apply);
  answers.push({
    question: `How do I apply to ${facts.employer}?`,
    answer: [
      `Pick an opening below and choose Apply at source. It opens the application on ${applicationHost ?? "the employer's hiring site"}.`,
      careersUrl && host
        ? `${possessive(facts.employer)} own careers page is ${host}${new URL(careersUrl).pathname.replace(/\/$/u, "")}.`
        : null,
      foundThrough
        ? `These listings were found through ${foundThrough}.`
        : null,
    ]
      .filter(Boolean)
      .join(" "),
  });
  return answers;
}

/** The meta description: counts, towns, schedules, and where applying happens. */
export function employerCareersDescription(facts: EmployerHiringFacts): string {
  const schedule = facts.scheduleShort
    ? ` (${facts.scheduleShort.replace(" and ", ", ")})`
    : "";
  const own = possessive(facts.employer);
  const variants: [number, string][] = [
    [3, ` Each listing links to apply on ${own} own site.`],
    [2, ` Each listing links to apply on ${own} own site.`],
    [3, ` Apply on ${own} own site.`],
    [2, ` Apply on ${own} own site.`],
    [1, ` Apply on ${own} own site.`],
    [2, " Apply on the employer’s site."],
    [1, " Apply on the employer’s site."],
    [0, " Apply on the employer’s site."],
  ];
  const candidates = variants.map(([shown, apply]) => {
    const towns = facts.towns.slice(0, shown).map((town) => town.label);
    const more = facts.towns.length - towns.length;
    const where = towns.length
      ? ` in ${towns.join(", ")}${more ? ` and ${plural(more, "more town")}` : ""}`
      : "";
    return `${plural(facts.count, "open job")} at ${facts.employer}${where}${schedule}.${apply}`;
  });
  // Fewer towns and shorter words before losing the apply sentence to the cut.
  return (
    candidates.find((text) => text.length <= DESCRIPTION_LENGTH) ??
    candidates[0]!
  );
}

export function employerLocationDescription(
  facts: EmployerHiringFacts,
  place: string,
): string {
  const schedule = facts.scheduleShort ? ` (${facts.scheduleShort})` : "";
  const pay = facts.pay[0]
    ? ` Posted pay: ${formatPayRange(facts.pay[0])}.`
    : "";
  const lead = `${plural(facts.count, "opening")} at ${facts.employer} in ${place}${schedule}.`;
  const apply = ` Apply on ${possessive(facts.employer)} own site.`;
  const full = `${lead}${pay}${apply}`;
  return full.length <= DESCRIPTION_LENGTH ? full : `${lead}${apply}${pay}`;
}

/** schema.org FAQPage repeating the answers the page shows. */
export function hiringFaqPage(answers: readonly HiringAnswer[], url: string) {
  return {
    "@type": "FAQPage",
    url,
    mainEntity: answers.map((entry) => ({
      "@type": "Question",
      name: entry.question,
      acceptedAnswer: { "@type": "Answer", text: entry.answer },
    })),
  };
}
