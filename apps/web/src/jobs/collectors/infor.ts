import { z } from "zod";

import type { RawJobPosting, RawLocation } from "../types";

import {
  type CollectorConfig,
  count,
  defineCollector,
  strings,
} from "./adapter";
import {
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  employmentTypeFromText,
  stringValue,
} from "./http";
import { type CollectorResult } from "./types";

import { type CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import {
  DEFAULT_USER_AGENT,
  type CollectorFetchOptions,
  type CollectorResponse,
} from "@/lib/http/collectionTypes";

const inforLandmarkConfig = {
  /** The board's Jobs web app root, e.g. `https://css-….inforcloudsuite.com/hcm/Jobs`. */
  appUrl: z.string(),
  /** Landmark HROrganization context key, e.g. `1000` or `CHS`. */
  hrOrganization: z.string(),
  /**
   * External boards to read, canonical first: a requisition posted to
   * several keeps the first board's page.
   */
  jobBoards: strings,
  /** Rows per list page; boards answer up to a few hundred. */
  pageSize: count.optional(),
  maxJobs: count.optional(),
  /** Read each posting form for its description and posted salary. */
  includeDetails: z.boolean().optional(),
};

export type InforLandmarkCollectorConfig = CollectorConfig<
  typeof inforLandmarkConfig
>;

export const inforLandmarkCollector = defineCollector({
  name: "infor-landmark-jobs",
  config: inforLandmarkConfig,
  collect: collectInforLandmarkJobsResult,
});

/**
 * Infor Landmark (CloudSuite HCM / Lawson GHR) "Candidate Experience" job
 * boards, e.g. Kaleida Health's
 * `css-….inforcloudsuite.com/hcm/Jobs/form/JobBoard(1000,KH-EXTERNAL)…`.
 *
 * The board is an Angular client over two JSON reads it makes itself:
 * `list/JobPosting.JobSearchList?pageop=load&output=json` for the postings and
 * `form/JobPosting(org,req,seq).JobPostingDisplay?pageop=load` for one
 * posting. Every visitor gets an anonymous session: the first read redirects
 * through the host's own `/sso/SSOServlet?_action=LOGINASSERT`, which sets
 * session cookies without credentials and redirects back. The collector
 * follows those same-host redirects with a cookie jar; it never signs in.
 */

const fieldSchema = z
  .object({ value: z.union([z.string(), z.number(), z.boolean()]).nullish() })
  .passthrough();
const rowSchema = z.object({
  fields: z.record(z.string(), fieldSchema.nullish()),
});
const listSchema = z.object({
  dataViewSet: z.object({
    data: z.array(z.unknown()),
    recordCount: z.number().int().nonnegative().nullish(),
    pagingInfo: z.object({ hasNext: z.boolean().nullish() }).nullish(),
    pagingUrls: z.object({ nextPageUrl: z.string().nullish() }).nullish(),
  }),
});
const detailSchema = z.object({
  fields: z.record(z.string(), fieldSchema.nullish()),
});
type InforFields = z.infer<typeof rowSchema>["fields"];

/**
 * Infor's SSO servlet sends only `Mozilla/…` clients through the anonymous
 * LOGINASSERT redirect; any other agent gets an empty 200. This is the usual
 * crawler form (as Googlebot's): it still names the collector and a contact.
 */
export const INFOR_USER_AGENT = `Mozilla/5.0 (compatible; ${DEFAULT_USER_AGENT}; +https://buffaloprojects.com)`;

/** Same-host redirects one read may take: board → SSO servlet → board. */
const MAX_REDIRECTS = 4;
const MAX_PAGES = 20;

const DESCRIPTION_FIELD = "_op_PositionDescription_spc_translation_cp_";
const SALARY_FIELD =
  "_op_FormattedSalaryRangeAmountWithCurrencyCodeAndPayRate_spc_translation_cp_";
const WORK_TYPE_FIELD = "_op_WorkType_prd_Description_spc_translation_cp_";

interface InforPostingKey {
  organization: string;
  requisition: string;
  posting: string;
}

interface InforListing {
  key: InforPostingKey;
  board: string;
  fields: InforFields;
}

function appRoot(config: InforLandmarkCollectorConfig): string {
  return config.appUrl.replace(/\/+$/, "");
}

/** Landmark resource ids keep their parentheses and commas URL-encoded. */
function encodedResource(key: InforPostingKey): string {
  return encodeURIComponent(
    `JobPosting(${key.organization},${key.requisition},${key.posting})`,
  ).replace(/[()]/g, (char) => (char === "(" ? "%28" : "%29"));
}

function sessionKeys(
  config: InforLandmarkCollectorConfig,
  board: string,
): string {
  return `csk.JobBoard=${encodeURIComponent(board)}&csk.HROrganization=${encodeURIComponent(config.hrOrganization)}`;
}

function listUrl(
  config: InforLandmarkCollectorConfig,
  board: string,
  pageSize: number,
): string {
  return `${appRoot(config)}/list/JobPosting.JobSearchList?pageop=load&pagesize=${pageSize}&output=json&${sessionKeys(config, board)}`;
}

function detailUrl(
  config: InforLandmarkCollectorConfig,
  listing: Pick<InforListing, "key" | "board">,
): string {
  return `${appRoot(config)}/form/${encodedResource(listing.key)}.JobPostingDisplay?pageop=load&pagesize=1&${sessionKeys(config, listing.board)}`;
}

/** The page the board itself opens for a posting; it carries Apply. */
function postingUrl(
  config: InforLandmarkCollectorConfig,
  listing: Pick<InforListing, "key" | "board">,
): string {
  const resource = encodedResource(listing.key);
  return `${appRoot(config)}/form/${resource}.JobPostingDisplay?navigation=${resource}.JobPostingDisplayNav&${sessionKeys(config, listing.board)}`;
}

/** Landmark keys are numbers (`JobRequisition: 25544`) or strings. */
const scalarTextSchema = z.union([
  z.string(),
  z.number().finite().transform(String),
]);

function fieldText(fields: InforFields, name: string): string | null {
  const parsed = scalarTextSchema.safeParse(fields[name]?.value);
  return parsed.success ? stringValue(parsed.data) : null;
}

/** `20261023` → `2026-10-23`; Landmark writes an empty date as zeros. */
function landmarkDate(value: string | null): string | null {
  const match = /^(\d{4})(\d{2})(\d{2})$/.exec(value ?? "");
  if (!match || match[1] === "0000") {
    return null;
  }
  return `${match[1]}-${match[2]}-${match[3]}`;
}

/** `US:NY:Buffalo` → country, state, city. */
function landmarkLocation(fields: InforFields): RawLocation | string | null {
  const raw = fieldText(fields, "LocationOfJob");
  if (!raw) {
    return null;
  }
  const [country, region, city] = raw.split(":").map((part) => part.trim());
  if (!city || !region) {
    return raw;
  }
  return { city, region, country: country || null };
}

function postingKey(fields: InforFields): InforPostingKey | null {
  const organization = fieldText(fields, "HROrganization");
  const requisition = fieldText(fields, "JobRequisition");
  const posting = fieldText(fields, "JobPosting");
  if (!organization || !requisition || !posting) {
    return null;
  }
  return { organization, requisition, posting };
}

/** A posted range, or null for the board's empty `0 - 0 per hour`. */
function statedSalary(fields: InforFields): string | null {
  const text = fieldText(fields, SALARY_FIELD);
  return text && /[1-9]/.test(text) ? text : null;
}

function inforRawPosting(
  config: InforLandmarkCollectorConfig,
  source: ReturnType<typeof buildSource>,
  listing: InforListing,
  detail: InforFields | null,
): RawJobPosting {
  const url = canonicalUrl(postingUrl(config, listing));
  const fields = listing.fields;
  return {
    source,
    // The requisition outlives a repost and is shared across the tenant's
    // boards, so one opening keeps one id.
    externalId: `${listing.key.organization}-${listing.key.requisition}`,
    title:
      fieldText(fields, "_op_Description_spc_translation_cp_") ??
      fieldText(fields, "Description"),
    employer: source.organization ?? null,
    url,
    applicationUrl: url,
    description: detail ? fieldText(detail, DESCRIPTION_FIELD) : null,
    location: landmarkLocation(fields),
    pay: detail ? statedSalary(detail) : null,
    opportunityKind: config.opportunityKind ?? "job",
    sector: source.sector,
    sourceTier: source.sourceTier,
    employmentType: employmentTypeFromText(fieldText(fields, WORK_TYPE_FIELD)),
    postedAt: landmarkDate(fieldText(fields, "PostingDateRange_prd_Begin")),
  };
}

function splitSetCookieHeader(value: string): string[] {
  return value.split(/,(?=\s*[^;,\s]+=)/g);
}

/** Session cookies the board sets on its own host, name → value. */
class CookieJar {
  readonly #cookies = new Map<string, string>();

  absorb(headers: CollectorResponse["headers"]): void {
    const values =
      headers?.getSetCookie?.() ??
      (headers?.get("set-cookie")
        ? splitSetCookieHeader(headers.get("set-cookie") ?? "")
        : []);
    for (const value of values) {
      const pair = value.split(";", 1)[0]?.trim() ?? "";
      const separator = pair.indexOf("=");
      if (separator > 0) {
        this.#cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
      }
    }
  }

  header(): string | null {
    return this.#cookies.size === 0
      ? null
      : [...this.#cookies]
          .map(([name, value]) => `${name}=${value}`)
          .join("; ");
  }
}

/**
 * GETs a board JSON read, following the anonymous-session redirects on the
 * board's own host (any other host is refused by the host policy).
 */
async function inforJson(
  config: InforLandmarkCollectorConfig,
  url: string,
  jar: CookieJar,
  options: CollectorFetchOptions,
): Promise<{ data: unknown; status: number }> {
  let next = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const cookie = jar.header();
    const response = await fetchTextWithStatus(next, {
      ...options,
      ...hostPolicyForUrl(appRoot(config)),
      userAgent: options.userAgent ?? INFOR_USER_AGENT,
      redirect: "manual",
      headers:
        cookie === null
          ? { Accept: "application/json", ...options.headers }
          : { Accept: "application/json", Cookie: cookie, ...options.headers },
    });
    jar.absorb(response.headers);
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers?.get("location");
      const target = location ? canonicalUrl(location, next) : null;
      if (!target) {
        throw new CollectorError(
          "Infor board redirected without a usable Location",
          "invalid_response",
          response.status,
        );
      }
      next = target;
      continue;
    }
    try {
      return { data: JSON.parse(response.text), status: response.status };
    } catch (error) {
      // An HTML shell or an empty body here means the session never took.
      throw new CollectorError(
        "Infor board answered without JSON (no anonymous session)",
        "invalid_json",
        response.status,
        error,
      );
    }
  }
  throw new CollectorError(
    `Infor board redirected more than ${MAX_REDIRECTS} times`,
    "invalid_response",
  );
}

async function fetchDetail(
  config: InforLandmarkCollectorConfig,
  listing: InforListing,
  jar: CookieJar,
  options: CollectorFetchOptions,
): Promise<InforFields> {
  const response = await inforJson(
    config,
    detailUrl(config, listing),
    jar,
    options,
  );
  const parsed = detailSchema.safeParse(response.data);
  if (!parsed.success || !fieldText(parsed.data.fields, DESCRIPTION_FIELD)) {
    throw new CollectorError(
      "Infor posting form carried no description",
      "invalid_response",
      response.status,
    );
  }
  return parsed.data.fields;
}

/** `…/Jobs/form/JobPosting(1000,19821,1).JobPostingDisplay`, decoded. */
const POSTING_PATH =
  /^(\/.*\/Jobs)\/form\/JobPosting\(([^,()]+),([^,()]+),([^,()]+)\)\.JobPostingDisplay$/u;

/** The board app, posting key and board a posting page's URL names. */
function inforPostingTarget(url: string): {
  config: InforLandmarkCollectorConfig;
  listing: Pick<InforListing, "key" | "board">;
} | null {
  let parsed: URL;
  let path: string;
  try {
    parsed = new URL(url);
    path = decodeURIComponent(parsed.pathname);
  } catch {
    return null;
  }
  const match = POSTING_PATH.exec(path);
  const board = parsed.searchParams.get("csk.JobBoard");
  if (!match?.[1] || !match[2] || !match[3] || !match[4] || !board) {
    return null;
  }
  const key = {
    organization: match[2],
    requisition: match[3],
    posting: match[4],
  };
  return {
    config: {
      appUrl: `${parsed.origin}${match[1]}`,
      hrOrganization:
        parsed.searchParams.get("csk.HROrganization") ?? key.organization,
      jobBoards: [board],
    },
    listing: { key, board },
  };
}

/**
 * The posting form has no `LocationOfJob` or work-type field; it states both
 * in one line, `US:NY:Buffalo | Corporate Administration | Full-Time`.
 */
const LOCATION_CATEGORY_WORK_TYPE_FIELD =
  "_op_JobRequisitionLocationCategoryWorkType_spc_translation_cp_";

function formAsListingFields(detail: InforFields): InforFields {
  const parts = (fieldText(detail, LOCATION_CATEGORY_WORK_TYPE_FIELD) ?? "")
    .split("|")
    .map((part) => part.trim());
  const location = parts.length >= 2 ? parts[0] : undefined;
  const workType = parts.length >= 3 ? parts.at(-1) : undefined;
  const fields: InforFields = {};
  if (location) {
    fields["LocationOfJob"] = { value: location };
  }
  if (workType) {
    fields[WORK_TYPE_FIELD] = { value: workType };
  }
  return { ...fields, ...detail };
}

/** The SSO servlet's `Mozilla/…` rule, keeping the caller's own agent name. */
function inforCompatibleUserAgent(userAgent: string | undefined): string {
  if (!userAgent) {
    return INFOR_USER_AGENT;
  }
  return userAgent.startsWith("Mozilla/")
    ? userAgent
    : `Mozilla/5.0 (compatible; ${userAgent})`;
}

export type InforPostingRead =
  | { status: "open"; posting: RawJobPosting }
  /** The board answered that the posting record does not exist. */
  | { status: "missing"; message: string };

/**
 * Reads one posting from its board page's URL the way the collector reads
 * it: the anonymous-session JSON form read, parsed by the collector's own
 * field mapping. Null when the URL is not an Infor Landmark posting page.
 * Fetch failures throw `CollectorError`, as the collector's reads do.
 */
export async function readInforPosting(
  url: string,
  options: CollectorFetchOptions = {},
): Promise<InforPostingRead | null> {
  const target = inforPostingTarget(url);
  if (!target) {
    return null;
  }
  const { config, listing } = target;
  const response = await inforJson(
    config,
    detailUrl(config, listing),
    new CookieJar(),
    { ...options, userAgent: inforCompatibleUserAgent(options.userAgent) },
  );
  const parsed = detailSchema.safeParse(response.data);
  if (!parsed.success) {
    const missing = z
      .object({
        status: z.literal("DOES_NOT_EXIST"),
        message: z.string().nullish(),
      })
      .safeParse(response.data);
    if (missing.success) {
      return {
        status: "missing",
        message: missing.data.message ?? "Job Posting does not exist.",
      };
    }
    throw new CollectorError(
      "Infor posting form omitted fields",
      "invalid_response",
      response.status,
    );
  }
  const root = appRoot(config);
  const source = buildSource(
    config,
    `infor:${new URL(root).host}:${config.hrOrganization}`,
    root,
    "Infor Landmark job board",
  );
  const fields = formAsListingFields(parsed.data.fields);
  return {
    status: "open",
    posting: inforRawPosting(
      config,
      source,
      { ...listing, fields },
      parsed.data.fields,
    ),
  };
}

/**
 * Reads every board in `jobBoards` (one tenant can post one requisition to
 * several, e.g. Kaleida's system board and Olean General's), keeping each
 * requisition once from the first board that lists it. Each board's listing
 * is proved complete against its `recordCount`; each posting's form supplies
 * the description and any posted salary range. Posting end dates are
 * administrative and are not taken as deadlines.
 */
export async function collectInforLandmarkJobsResult(
  config: InforLandmarkCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const root = appRoot(config);
  const source = buildSource(
    config,
    `infor:${new URL(root).host}:${config.hrOrganization}`,
    root,
    "Infor Landmark job board",
  );
  const pageSize = boundedInteger(config.pageSize, 100, 200);
  const maxJobs = boundedInteger(config.maxJobs, 1000, 1000);
  const includeDetails = config.includeDetails ?? true;
  const jar = new CookieJar();
  const listings: InforListing[] = [];
  const seenRequisitions = new Set<string>();
  const failures: CollectorFailure[] = [];
  const detailFailures: CollectorFailure[] = [];
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  const boardNotes: string[] = [];
  let truncated = false;
  let capped = false;

  for (const board of config.jobBoards) {
    let url: string | null = listUrl(config, board, pageSize);
    let boardRows = 0;
    let boardTotal: number | null = null;
    for (let page = 0; url && page < MAX_PAGES; page += 1) {
      let parsed: z.infer<typeof listSchema>["dataViewSet"];
      try {
        const response = await inforJson(config, url, jar, options);
        httpStatus = response.status;
        pagesFetched += 1;
        const list = listSchema.safeParse(response.data);
        if (!list.success) {
          throw new CollectorError(
            "Infor job list omitted dataViewSet.data",
            "invalid_response",
            response.status,
          );
        }
        parsed = list.data.dataViewSet;
      } catch (error) {
        failures.push(collectorFailure(error, "listing", canonicalUrl(url)));
        break;
      }
      boardTotal ??= parsed.recordCount ?? null;
      boardRows += parsed.data.length;

      // Rows that fail the schema are skipped and surface as a count shortfall.
      for (const value of parsed.data) {
        const row = rowSchema.safeParse(value);
        const key = row.success ? postingKey(row.data.fields) : null;
        if (!row.success || !key) {
          boardRows -= 1;
          continue;
        }
        const requisition = `${key.organization}-${key.requisition}`;
        if (seenRequisitions.has(requisition)) {
          continue;
        }
        if (listings.length >= maxJobs) {
          capped = true;
          continue;
        }
        seenRequisitions.add(requisition);
        listings.push({ key, board, fields: row.data.fields });
      }

      const nextPageUrl = stringValue(parsed.pagingUrls?.nextPageUrl);
      url =
        parsed.pagingInfo?.hasNext === true &&
        nextPageUrl &&
        parsed.data.length > 0
          ? `${nextPageUrl}&output=json`
          : null;
    }
    if (boardTotal !== null) {
      boardNotes.push(`${board}: ${boardTotal} postings`);
      if (boardRows < boardTotal && failures.length === 0) {
        truncated = true;
        failures.push({
          kind: "listing",
          code: "truncated",
          message: `Infor board ${board} listing stopped at ${boardRows} of ${boardTotal} postings`,
          httpStatus,
          url: canonicalUrl(listUrl(config, board, pageSize)),
          externalId: null,
        });
      }
    }
  }

  const jobs: RawJobPosting[] = [];
  for (const listing of listings) {
    let detail: InforFields | null = null;
    if (includeDetails) {
      try {
        detail = await fetchDetail(config, listing, jar, options);
      } catch (error) {
        detailFailures.push({
          ...collectorFailure(
            error,
            "detail",
            canonicalUrl(postingUrl(config, listing)),
            `${listing.key.organization}-${listing.key.requisition}`,
          ),
          kind: "detail",
        });
      }
    }
    jobs.push(inforRawPosting(config, source, listing, detail));
  }

  if (capped && failures.length === 0) {
    truncated = true;
    failures.push({
      kind: "listing",
      code: "truncated",
      message: `Infor boards list more than the ${maxJobs}-posting bound`,
      httpStatus,
      url: canonicalUrl(root),
      externalId: null,
    });
  }
  const result = collectorResult(
    jobs,
    pagesFetched,
    httpStatus,
    detailFailures,
    failures,
    truncated,
  );
  // Distinct requisitions across the boards; per-board totals in the notes.
  result.evidence = {
    sourceTotal: seenRequisitions.size,
    notes: boardNotes,
  };
  return result;
}
