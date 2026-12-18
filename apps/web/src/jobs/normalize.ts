import { withoutDateZone } from "./activeEvidence";
import { canonicalizeText, canonicalEmployer } from "./employerIdentity";
import {
  isStandaloneWnyPlace,
  isWnyLocationText,
  separateStateCode,
  trailingWnyPlace,
  usStateCode,
} from "./geography";
import {
  normalizeImageProvenance,
  normalizeImageReviewState,
} from "./imageMetadata";
import { isPlausiblePay, roundToCents } from "./payPlausibility";
import { ANNUAL_FACTOR } from "./payUnits";
import {
  OpportunityKindSchema,
  SectorSchema,
  SourceTierSchema,
  EmploymentTypeSchema,
  WorkModeSchema,
} from "./schema";
import type {
  Compensation,
  CompensationPeriod,
  CompensationProvenance,
  EmploymentType,
  Freshness,
  ImageReference,
  JobPosting,
  JobSource,
  NormalizedLocation,
  OpportunityKind,
  Sector,
  SourceTier,
  WorkMode,
} from "./schema";
import { statedEmploymentType } from "./statedEmploymentType";
import type {
  RawCompensationInput,
  RawJobPosting,
  RawJobSource,
  RawLocation,
} from "./types";
import { normalizedLocationWorkMode } from "./workMode";

import { decodeHtmlEntities } from "@/lib/htmlEntities";

const UNKNOWN_SOURCE_ID = "unknown";

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Collector values remain untrusted until this normalizer returns a string.
export function trimOrNull(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This guard narrows untrusted collector input before field access.
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readString(
  record: Record<string, unknown> | null,
  key: string,
): string | null {
  return record ? trimOrNull(record[key]) : null;
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Collector identifiers remain untrusted until normalized here.
function normalizeIdPart(value: unknown): string | null {
  const trimmed = trimOrNull(value);
  if (!trimmed) {
    return null;
  }

  return trimmed
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Create an ID that is stable across collection runs and independent of a
 * posting's title, pay, or current URL.
 */
export function stableJobId(
  sourceId: string | null | undefined,
  externalId: string | null | undefined,
): string | null {
  const sourcePart = normalizeIdPart(sourceId);
  const externalPart = normalizeIdPart(externalId);

  return sourcePart && externalPart ? `${sourcePart}:${externalPart}` : null;
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Collector titles remain untrusted until canonicalized here.
export function canonicalTitle(value: unknown): string | null {
  return canonicalizeText(trimOrNull(value));
}

export function titleEmployerFingerprint(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- Collector titles remain untrusted until this fingerprint normalizes them.
  title: unknown,
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- Collector employer names remain untrusted until this fingerprint normalizes them.
  employer: unknown,
): string | null {
  const titlePart = canonicalTitle(title);
  const employerPart = canonicalEmployer(trimOrNull(employer));

  if (!titlePart && !employerPart) {
    return null;
  }

  return `title:${titlePart ?? "unknown"}|employer:${employerPart ?? "unknown"}`;
}

function normalizeWorkMode(value: unknown): WorkMode {
  const parsed = WorkModeSchema.safeParse(value);
  return parsed.success ? parsed.data : "unknown";
}

const COUNTRIES = {
  us: "US",
  usa: "US",
  "united states": "US",
  "united states of america": "US",
  canada: "CA",
  india: "IN",
  mexico: "MX",
  pakistan: "PK",
} as const;

const COUNTRY_CODES = new Map<string, string>(Object.entries(COUNTRIES));

function countryCode(value: string): string | null {
  return COUNTRY_CODES.get(value.trim().toLowerCase()) ?? null;
}

/** A named city, or the WNY town a site such as "Alden Plant Alden" ends with. */
function cityName(value: string | null): string | null {
  return value ? (trailingWnyPlace(value) ?? value) : null;
}

function lastLocationSegmentAsCity(value: string): string | null {
  const segments = value
    .split(",")
    .map((segment) => trimOrNull(segment))
    .filter((segment): segment is string => segment !== null);
  const candidate = segments.at(-1) ?? null;
  if (!candidate) {
    return null;
  }

  const hyphenSegments = candidate.split(/\s[-–—]\s/);
  return cityName(trimOrNull(hyphenSegments.at(-1)));
}

/** One place without commas: "Buffalo NY", "Pakistan", "United States-New York-Buffalo", or a site name. */
function parseSinglePlace(
  value: string,
): Pick<NormalizedLocation, "city" | "region" | "country"> {
  const stateShorthand = /^(.+?)\s+([A-Z]{2})$/u.exec(value);
  if (stateShorthand?.[1] && usStateCode(stateShorthand[2] ?? "")) {
    return {
      city: cityName(trimOrNull(stateShorthand[1])),
      region: stateShorthand[2] ?? null,
      country: null,
    };
  }
  const region = usStateCode(value);
  if (region) {
    return { city: null, region, country: null };
  }
  const country = countryCode(value);
  if (country) {
    return { city: null, region: null, country };
  }
  const [countryPart, regionPart, ...cityParts] = value.split("-");
  const hierarchy =
    countryPart && regionPart && cityParts.length > 0
      ? {
          country: countryCode(countryPart),
          region: usStateCode(regionPart),
          city: trimOrNull(cityParts.join("-")),
        }
      : null;
  if (hierarchy?.country && hierarchy.region) {
    return hierarchy;
  }
  // A lone name that is not a known town is a building or campus, not a city.
  return { city: trailingWnyPlace(value), region: null, country: null };
}

function withoutWorkMode(value: string): string | null {
  return trimOrNull(
    value
      .replace(/\b(?:remote|hybrid|on[- ]?site)\b/gi, " ")
      .replace(/^[\s\-–—|()]+|[\s\-–—|(),]+$/g, ""),
  );
}

const POSTAL_CODE = /(?<=[\s,(])\d{5}(?:-\d{4})?\b/gu;

function parseLocationString(
  value: string,
): Pick<
  NormalizedLocation,
  | "display"
  | "address"
  | "city"
  | "region"
  | "postalCode"
  | "country"
  | "workMode"
> {
  const display = trimOrNull(value);
  if (!display) {
    return {
      display: null,
      address: null,
      city: null,
      region: null,
      postalCode: null,
      country: null,
      workMode: "unknown",
    };
  }

  const workMode = normalizedLocationWorkMode(display);
  // A posting listing several places is described by its WNY place.
  const places = display.split(";");
  const place = places.find(isWnyLocationText) ?? places[0] ?? display;
  const postalCode = place.match(POSTAL_CODE)?.[0] ?? null;
  const withoutPostalCode = place.replace(POSTAL_CODE, " ");
  // "Williamsville, NY (Independent Health)" names the place outside the
  // parentheses; "Remote (New York, NY)" names it inside.
  const withoutMode =
    withoutWorkMode(withoutPostalCode.replace(/\([^)]*\)/gu, " ")) ??
    withoutWorkMode(/\(([^)]*)\)/u.exec(withoutPostalCode)?.[1] ?? "");

  if (!withoutMode) {
    return {
      display,
      address: null,
      city: null,
      region: null,
      postalCode,
      country: null,
      workMode,
    };
  }

  const commaSegments = separateStateCode(withoutMode)
    .split(",")
    .map((segment) => trimOrNull(segment))
    .filter((segment): segment is string => segment !== null);
  // "Buffalo, NY, USA" ends in a country, not a region.
  const country =
    commaSegments.length >= 2 ? countryCode(commaSegments.at(-1) ?? "") : null;
  if (country) {
    commaSegments.pop();
  }

  if (commaSegments.length < 2) {
    const single = parseSinglePlace(commaSegments[0] ?? withoutMode);
    return {
      display,
      address: null,
      ...single,
      country: single.country ?? country,
      postalCode,
      workMode,
    };
  }

  const regionText = commaSegments.at(-1) ?? "";
  // County notices sometimes end at the town, without a state.
  if (
    commaSegments.length === 2 &&
    /^\d+\s/u.test(commaSegments[0] ?? "") &&
    isStandaloneWnyPlace(regionText)
  ) {
    return {
      display,
      address: commaSegments[0] ?? null,
      city: regionText,
      region: null,
      postalCode,
      country,
      workMode,
    };
  }
  return {
    display,
    address:
      commaSegments.length >= 3
        ? commaSegments.slice(0, -2).join(", ") || null
        : null,
    city: lastLocationSegmentAsCity(commaSegments.slice(0, -1).join(",")),
    region: usStateCode(regionText) ?? regionText,
    postalCode,
    country,
    workMode,
  };
}

/** Normalize location text/fields while deliberately leaving coordinates null. */
export function normalizeLocation(
  input: string | RawLocation | NormalizedLocation | null | undefined,
): NormalizedLocation {
  if (typeof input === "string") {
    const parsed = parseLocationString(input);
    return {
      original: trimOrNull(input),
      latitude: null,
      longitude: null,
      ...parsed,
    };
  }

  if (!isRecord(input)) {
    return {
      original: null,
      display: null,
      address: null,
      city: null,
      region: null,
      postalCode: null,
      country: null,
      workMode: "unknown",
      latitude: null,
      longitude: null,
    };
  }

  const rawValue = readString(input, "raw");
  const original =
    readString(input, "original") ?? rawValue ?? readString(input, "display");
  const display = readString(input, "display") ?? rawValue ?? original;
  const parsed = display ? parseLocationString(display) : null;
  const address = readString(input, "address") ?? parsed?.address ?? null;
  const city = readString(input, "city") ?? parsed?.city ?? null;
  const region = readString(input, "region") ?? parsed?.region ?? null;
  const postalCode =
    readString(input, "postalCode") ?? parsed?.postalCode ?? null;
  const country = readString(input, "country") ?? parsed?.country ?? null;
  const explicitWorkMode = normalizeWorkMode(input["workMode"]);
  const workMode =
    explicitWorkMode !== "unknown"
      ? explicitWorkMode
      : (parsed?.workMode ?? normalizedLocationWorkMode(display));

  const generatedDisplay =
    display ??
    ([address, city, region, postalCode, country]
      .filter((part): part is string => part !== null)
      .join(", ") ||
      null);

  return {
    original,
    display: generatedDisplay,
    address,
    city,
    region,
    postalCode,
    country,
    workMode,
    latitude: null,
    longitude: null,
  };
}

function normalizeCompensationPeriod(value: unknown): CompensationPeriod {
  switch (value) {
    case "hour":
    case "day":
    case "week":
    case "month":
    case "year":
    case "semester":
      return value;
    case "hourly":
    case "per_hour":
      return "hour";
    case "daily":
    case "per_day":
      return "day";
    case "weekly":
    case "per_week":
      return "week";
    case "monthly":
    case "per_month":
      return "month";
    case "annual":
    case "annually":
    case "per_year":
      return "year";
    default:
      return "unknown";
  }
}

function detectCompensationPeriod(text: string): CompensationPeriod {
  // "$140 - $230 per 6 hr day" is a day rate; the shift length is no period.
  const value = text.replace(
    /\b\d+(?:\.\d+)?\s*-?\s*(?:hrs?|hours?)\.?\s+(?=(?:day|shift)\b)/gi,
    "",
  );
  if (/\bsemester\b/i.test(value)) {
    return "semester";
  }
  if (/\b(?:hour|hr|hourly)\b|\/\s*h(?:r)?\b/i.test(value)) {
    return "hour";
  }
  if (/\b(?:day|daily|diem)\b|\/\s*d(?:ay)?\b/i.test(value)) {
    return "day";
  }
  if (/\b(?:week|weekly)\b|\/\s*w(?:k|eek)?\b/i.test(value)) {
    return "week";
  }
  if (/\b(?:month|monthly)\b|\/\s*m(?:o|onth)?\b/i.test(value)) {
    return "month";
  }
  if (/\b(?:year|yr|annual|annually|salary|salaried)\b/i.test(value)) {
    return "year";
  }
  return "unknown";
}

function normalizeCompensationProvenance(
  value: unknown,
): CompensationProvenance {
  return value === "disclosed" || value === "estimated" ? value : "unknown";
}

/** Pay wording that calls itself an estimate rather than the offer. */
function describesEstimate(value: string): boolean {
  return (
    /\b(?:anticipated|anticipate|estimated|estimate|projected|projection|target|targeted|expected)\b/i.test(
      value,
    ) || /\bstarting\s+range\b/i.test(value)
  );
}

function finiteNumber(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }
  return value;
}

/** "$62,353.20- $65,000.00/yr" reads 62353.2 and 65000, not 62 and 353.2. */
function parseAmountText(value: string): number[] {
  const matches =
    value.match(
      /(?<![\d.])(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?!\d|\.\d)/g,
    ) ?? [];
  return matches
    .map((match) => Number(match.replace(/,/g, "")))
    .filter((amount) => Number.isFinite(amount));
}

/** Currencies a WNY posting plausibly states. A word ("per", "LPN") is none. */
const CURRENCY_CODES = new Set(["USD", "CAD", "EUR", "GBP"]);

function currencyCode(value: string | null | undefined): string | null {
  const code = value?.trim().toUpperCase() ?? "";
  return CURRENCY_CODES.has(code) ? code : null;
}

function detectCurrency(value: string): string | null {
  for (const match of value.matchAll(/\b([A-Z]{3})\b/g)) {
    const code = currencyCode(match[1]);
    if (code) {
      return code;
    }
  }
  return value.includes("$") ? "USD" : null;
}

const AMOUNT = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?`;
const DOLLAR_BAND = new RegExp(
  String.raw`\$\s?(${AMOUNT})(?!\d|\.\d)\.?(?:\s*(?:-|–|—|to)\s*\$?\s?(${AMOUNT})(?!\d|\.\d))?`,
  "gi",
);

function amount(text: string): number {
  return Number(text.replace(/,/g, ""));
}

/**
 * Dollar amounts as stated: one band is its bound or range; several bands
 * ("LPN: $19.95-$23; RN: $25.52-$28") span lowest to highest. Numbers
 * without a dollar sign ("per 6 hr day") are not amounts when any have one.
 * "$50-55,000" is shorthand for 50,000–55,000.
 */
function parseDollarAmounts(value: string): number[] | null {
  const bands = [...value.matchAll(DOLLAR_BAND)].map((match) => {
    let low = amount(match[1] ?? "");
    const high = match[2] === undefined ? null : amount(match[2]);
    if (high !== null && low < 1_000 && high >= 1_000) {
      const scaled = low * 1_000;
      if (scaled <= high && scaled * 2 >= high) {
        low = scaled;
      }
    }
    return high === null ? [low] : [low, high];
  });
  if (bands.length === 0) {
    return null;
  }
  if (bands.length === 1) {
    return bands[0] ?? null;
  }
  const all = bands.flat();
  return [Math.min(...all), Math.max(...all)];
}

/**
 * A rate with no stated period: cents-scale amounts are hourly and
 * salary-scale amounts yearly. Anything between (a day rate, a stipend) is
 * not guessed.
 */
function inferredPeriod(
  min: number | null,
  max: number | null,
): CompensationPeriod {
  const amounts = [min, max].filter((value): value is number => value !== null);
  if (amounts.length === 0) {
    return "unknown";
  }
  if (amounts.every((value) => value >= 7 && value <= 100)) {
    return "hour";
  }
  if (amounts.every((value) => value >= 20_000)) {
    return "year";
  }
  return "unknown";
}

/** Periods whose plausible band, scaled to a year, is the yearly band. */
const ANNUAL_CHECKED = new Set<CompensationPeriod>(["hour", "day", "week"]);

function isPublishableRate(
  min: number | null,
  max: number | null,
  period: CompensationPeriod,
  currency: string | null,
): boolean {
  if (currency === null || !isPlausiblePay(min, max, period)) {
    return false;
  }
  const factor = period === "unknown" ? undefined : ANNUAL_FACTOR[period];
  return (
    !ANNUAL_CHECKED.has(period) ||
    factor === undefined ||
    isPlausiblePay(
      min === null ? null : min * factor,
      max === null ? null : max * factor,
      "year",
    )
  );
}

function compensationAnnualization(
  period: CompensationPeriod,
  min: number | null,
  max: number | null,
  provenance: CompensationProvenance,
): Pick<Compensation, "annualMin" | "annualMax" | "annualization"> {
  const factor = period === "unknown" ? undefined : ANNUAL_FACTOR[period];

  if (factor === undefined || (min === null && max === null)) {
    return { annualMin: null, annualMax: null, annualization: "not_available" };
  }

  return {
    annualMin: min === null ? null : roundToCents(min * factor),
    annualMax: max === null ? null : roundToCents(max * factor),
    annualization:
      period === "year"
        ? provenance === "unknown"
          ? "not_available"
          : provenance
        : "estimated",
  };
}

/**
 * Normalize pay a source states in its own pay field. Every caller passes a
 * collector's `pay`: the hiring system's salary field, the employer's
 * structured JSON-LD, or a labeled pay line on the employer's posting page.
 * Pay read out of free description text never arrives here; it lives only in
 * `facts.pay` with `origin: "description"` and the quote that states it.
 *
 * Provenance:
 * - `disclosed`: the source states the pay as the employer's. The default for
 *   a pay field, unless a collector says otherwise.
 * - `estimated`: a collector marks it estimated, or the wording calls it one
 *   ("anticipated", "target"). Never shown as the employer's pay.
 * - `unknown`: a collector cannot attribute it. Its numbers are dropped and
 *   only the source's words stay, so unattributed pay is never numeric.
 *
 * Annualized values are estimates when a standard work-year factor (2080
 * hours, 260 days, etc.) is applied, and are rounded to cents.
 */
export function normalizeCompensation(
  input: RawCompensationInput,
  declaredProvenance: CompensationProvenance = "unknown",
): Compensation | null {
  if (input === null || input === undefined) {
    return null;
  }

  const record = isRecord(input) ? input : null;
  const original = record ? readString(record, "original") : trimOrNull(input);
  const sourceText = original ?? "";
  const suppliedMin = record ? finiteNumber(record["min"]) : null;
  const suppliedMax = record ? finiteNumber(record["max"]) : null;
  const suppliedAmount = record ? finiteNumber(record["amount"]) : null;
  const explicitPeriod = record
    ? normalizeCompensationPeriod(record["period"])
    : "unknown";
  const suppliesAmounts =
    suppliedMin !== null || suppliedMax !== null || suppliedAmount !== null;
  // A supplied record without amounts is the employer's wording only
  // ("$4,500 per 3 credit hour course"); its words name no rate period.
  let period =
    explicitPeriod !== "unknown" || (record && !suppliesAmounts)
      ? explicitPeriod
      : detectCompensationPeriod(sourceText);
  const numbers = record
    ? []
    : (parseDollarAmounts(sourceText) ?? parseAmountText(sourceText));
  const upTo = /\b(?:up\s+to|max(?:imum)?|no\s+more\s+than)\b/i.test(
    sourceText,
  );
  const from = /\b(?:from|starting\s+at|minimum(?:\s+of)?)\b/i.test(sourceText);

  let min = suppliedMin;
  let max = suppliedMax;

  if (record && min === null && max === null && suppliedAmount !== null) {
    min = suppliedAmount;
    max = suppliedAmount;
  }

  if (!record && numbers.length > 0) {
    if (numbers.length >= 2) {
      min = numbers[0] ?? null;
      max = numbers[1] ?? null;
    } else if (upTo) {
      max = numbers[0] ?? null;
    } else if (from) {
      min = numbers[0] ?? null;
    } else {
      min = numbers[0] ?? null;
      max = numbers[0] ?? null;
    }
  }

  if (min !== null && max !== null && min > max) {
    [min, max] = [max, min];
  }

  if (period === "unknown") {
    period = inferredPeriod(min, max);
  }

  // "$0.00" is a hiring system's empty salary field, not pay.
  const amounts = [min, max].filter((value) => value !== null);
  if (amounts.length > 0 && amounts.every((value) => value <= 0)) {
    return null;
  }
  const currency = record
    ? (currencyCode(readString(record, "currency")) ??
      detectCurrency(sourceText))
    : detectCurrency(sourceText);
  // An amount no rate could be (a misread, a placeholder, per-course pay
  // read as hourly), or one with no period or currency to read it by, is not
  // structured pay. The employer's words stay.
  if (amounts.length > 0 && !isPublishableRate(min, max, period, currency)) {
    if (original === null) {
      return null;
    }
    min = null;
    max = null;
  }

  const statedProvenance = record ? record["provenance"] : undefined;
  const provenance: CompensationProvenance =
    min === null && max === null
      ? normalizeCompensationProvenance(statedProvenance)
      : statedProvenance === "unknown"
        ? "unknown"
        : statedProvenance === "disclosed" || statedProvenance === "estimated"
          ? statedProvenance
          : // A record that states no provenance takes its collector's
            // declaration (`COLLECTOR_PAY_PROVENANCE`); undeclared pay is
            // never the employer's. Employer wording that calls itself an
            // estimate stays one.
            declaredProvenance === "disclosed"
            ? describesEstimate(sourceText)
              ? "estimated"
              : "disclosed"
            : declaredProvenance;
  // Pay a collector cannot attribute is never published as numbers.
  if (provenance === "unknown" && (min !== null || max !== null)) {
    if (original === null) {
      return null;
    }
    min = null;
    max = null;
  }
  const annualized = compensationAnnualization(period, min, max, provenance);

  return {
    original,
    currency,
    min,
    max,
    period,
    provenance,
    ...annualized,
  };
}

function normalizeOpportunityKind(value: unknown): OpportunityKind {
  const parsed = OpportunityKindSchema.safeParse(value);
  return parsed.success ? parsed.data : "unknown";
}

/**
 * A title that names an internship ("Internship - Supply Chain", "Intern,
 * Electrical Engineering") is one, even when the source files every opening
 * as a job. "Internal Audit" is not, and a staff role that runs interns
 * ("Internship Program Coordinator") stays what the source says.
 */
const INTERNSHIP_TITLE = /\bintern(?:ship)?s?\b/iu;
const INTERN_STAFF_TITLE =
  /\bintern(?:ship)?s?\s+(?:program|coordinator|manager|recruit\w*|supervisor|director|lead|specialist|advisor|liaison)\b/iu;

function postingOpportunityKind(
  raw: RawJobPosting,
  title: string | null,
): OpportunityKind {
  const kind = normalizeOpportunityKind(raw.opportunityKind ?? raw.kind);
  if (
    (kind === "job" || kind === "unknown") &&
    title !== null &&
    INTERNSHIP_TITLE.test(title) &&
    !INTERN_STAFF_TITLE.test(title)
  ) {
    return "internship";
  }
  return kind;
}

function normalizeSector(value: unknown): Sector {
  const parsed = SectorSchema.safeParse(value);
  return parsed.success ? parsed.data : "unknown";
}

function normalizeSourceTier(value: unknown): SourceTier {
  const parsed = SourceTierSchema.safeParse(value);
  return parsed.success ? parsed.data : "unknown";
}

function normalizeEmploymentType(value: unknown): EmploymentType {
  const parsed = EmploymentTypeSchema.safeParse(value);
  return parsed.success ? parsed.data : "unknown";
}

/**
 * The hiring system's employment-type field, else the type the posting
 * states in its title or text (Tops: "accepting applications for current and
 * future part-time openings"). Unknown when neither states one.
 */
function postingEmploymentType(
  raw: RawJobPosting,
  title: string | null,
): EmploymentType {
  const field = normalizeEmploymentType(raw.employmentType);
  return field !== "unknown"
    ? field
    : (statedEmploymentType(title, raw.description)?.value ?? "unknown");
}

function normalizeFreshness(value: unknown): Freshness {
  switch (value) {
    case "current":
    case "stale":
    case "expired":
      return value;
    default:
      return "unknown";
  }
}

function normalizeImageReference(
  input: unknown,
  directUrl?: unknown,
  directSourceUrl?: unknown,
  directProvenance?: unknown,
  directReviewState?: unknown,
): ImageReference {
  const record = isRecord(input) ? input : null;
  const url =
    trimOrNull(directUrl) ??
    (typeof input === "string" ? trimOrNull(input) : readString(record, "url"));
  const sourceUrl =
    trimOrNull(directSourceUrl) ?? readString(record, "sourceUrl");

  return {
    url,
    sourceUrl,
    provenance: normalizeImageProvenance(
      directProvenance ?? record?.["provenance"],
    ),
    reviewState: normalizeImageReviewState(
      directReviewState ?? record?.["reviewState"],
    ),
  };
}

function unknownSource(sourceId: string): JobSource {
  return {
    sourceId,
    id: sourceId,
    organization: null,
    sourceUrl: null,
    url: null,
    sourceTier: "unknown",
    sector: "unknown",
    geography: null,
    platform: null,
    image: normalizeImageReference(null),
    verifiedAt: null,
  };
}

export function normalizeJobSource(
  input: JobSource | RawJobSource | string | null | undefined,
  fallbackSourceId?: string | null,
): JobSource {
  const record = isRecord(input) ? input : null;
  const sourceId =
    trimOrNull(record?.["sourceId"]) ??
    trimOrNull(record?.["id"]) ??
    trimOrNull(input) ??
    trimOrNull(fallbackSourceId) ??
    UNKNOWN_SOURCE_ID;

  if (!record) {
    return unknownSource(sourceId);
  }

  return {
    sourceId,
    id: sourceId,
    organization:
      readString(record, "organization") ?? readString(record, "name"),
    sourceUrl: readString(record, "sourceUrl") ?? readString(record, "url"),
    url: readString(record, "sourceUrl") ?? readString(record, "url"),
    sourceTier: normalizeSourceTier(record["sourceTier"]),
    sector: normalizeSector(record["sector"]),
    geography: readString(record, "geography"),
    platform: readString(record, "platform"),
    image: normalizeImageReference(record["image"]),
    verifiedAt: readString(record, "verifiedAt"),
    name: readString(record, "name"),
    sourceType: readString(record, "sourceType"),
    careersUrl: readString(record, "careersUrl"),
  };
}

export interface DuplicateClusteringInput {
  title?: string | null;
  employer?: string | null;
  canonicalTitle?: string | null;
  canonicalEmployer?: string | null;
  location?: string | RawLocation | NormalizedLocation | null;
}

/**
 * Source-independent key used to put likely copies of one opening together.
 * It intentionally excludes source IDs and external IDs so copies from two
 * official employers' ATS pages can still be reviewed as a cluster.
 */
export function duplicateClusteringKey(
  input: DuplicateClusteringInput,
): string {
  const title = canonicalTitle(input.canonicalTitle ?? input.title);
  const employer = canonicalEmployer(input.canonicalEmployer ?? input.employer);
  const location = normalizeLocation(input.location);
  const locationPart = canonicalizeText(
    [location.city, location.region, location.postalCode]
      .filter((part): part is string => part !== null)
      .join(" "),
  );

  return [
    employer ?? "unknown",
    title ?? "unknown",
    locationPart ?? "unknown",
  ].join("|");
}

/**
 * A title as the posting reads it. Hiring systems put HTML-escaped text in
 * their JSON (isolved writes "Marketing &amp; Communications Coordinator"),
 * sometimes escaped twice, so entities are decoded until none are left.
 */
export function postingText(value: string | null): string | null {
  let text = value;
  for (let pass = 0; text !== null && pass < 3; pass += 1) {
    const decoded = decodeHtmlEntities(text);
    if (decoded === text) {
      break;
    }
    text = decoded;
  }
  return trimOrNull(text);
}

/** A hiring system's deadline further than this past the posted date is its default. */
const MAX_DEADLINE_DAYS = 366;
const DAY_MS = 86_400_000;

/**
 * The hiring system's deadline, unless it cannot be a real one: isolved
 * fills `validThrough` with a date five years after posting
 * ("2031-12-15" on a job posted 2026-12-07) when the employer set none, and
 * the posting text never says it. A deadline more than a year after the
 * posted date is that placeholder, so the posting has no stated deadline.
 */
export function statedDeadline(
  deadline: string | null,
  postedAt: string | null,
): string | null {
  const due = Date.parse(deadline?.slice(0, 10) ?? "");
  const posted = Date.parse(postedAt?.slice(0, 10) ?? "");
  if (
    Number.isFinite(due) &&
    Number.isFinite(posted) &&
    due - posted > MAX_DEADLINE_DAYS * DAY_MS
  ) {
    return null;
  }
  return deadline;
}

/** Normalize a raw source record into the stable public index shape. */
export function normalizeJobPosting(
  raw: RawJobPosting,
  /** Where the collector's pay comes from (`COLLECTOR_PAY_PROVENANCE`). */
  payProvenance: CompensationProvenance = "unknown",
): JobPosting {
  const source = normalizeJobSource(raw.source, raw.sourceId);
  const externalId = trimOrNull(raw.externalId) ?? trimOrNull(raw.id);
  // Some boards prefix every title with "Apply Now!", which is not the role.
  const title = postingText(
    trimOrNull(raw.title)?.replace(/^\s*apply now!*\s*/iu, "") ?? null,
  );
  const employer =
    trimOrNull(raw.employer) ??
    trimOrNull(raw.organization) ??
    source.organization;
  const location = normalizeLocation(raw.location);
  const explicitWorkMode = normalizeWorkMode(raw.workMode);
  const workMode =
    explicitWorkMode !== "unknown" ? explicitWorkMode : location.workMode;
  const image = normalizeImageReference(
    raw.image,
    raw.imageUrl,
    raw.imageSourceUrl,
    raw.imageProvenance,
    raw.imageReviewState,
  );
  const canonicalTitleValue = canonicalTitle(title);
  const canonicalEmployerValue = canonicalEmployer(employer);
  const titleEmployerValue = titleEmployerFingerprint(title, employer);

  return {
    id: stableJobId(source.sourceId, externalId),
    sourceId: source.sourceId,
    source,
    externalId,
    title,
    employer,
    canonicalTitle: canonicalTitleValue,
    canonicalEmployer: canonicalEmployerValue,
    titleFingerprint: canonicalTitleValue,
    employerFingerprint: canonicalEmployerValue,
    titleEmployerFingerprint: titleEmployerValue,
    duplicateClusteringKey: duplicateClusteringKey({
      canonicalTitle: canonicalTitleValue,
      canonicalEmployer: canonicalEmployerValue,
      location,
    }),
    url: trimOrNull(raw.url),
    applicationUrl: trimOrNull(raw.applicationUrl) ?? trimOrNull(raw.url),
    description: trimOrNull(raw.description),
    location,
    compensation: normalizeCompensation(
      raw.compensation ?? raw.pay,
      payProvenance,
    ),
    opportunityKind: postingOpportunityKind(raw, title),
    sector: normalizeSector(raw.sector ?? source.sector),
    sourceTier: normalizeSourceTier(raw.sourceTier ?? source.sourceTier),
    workMode,
    employmentType: postingEmploymentType(raw, title),
    freshness: normalizeFreshness(raw.freshness),
    postedAt: trimOrNull(raw.postedAt),
    deadline: statedDeadline(
      withoutDateZone(trimOrNull(raw.deadline)),
      trimOrNull(raw.postedAt),
    ),
    image,
    imageUrl: image.url,
    imageSourceUrl: image.sourceUrl,
    imageProvenance: image.provenance,
    imageReviewState: image.reviewState,
  };
}
