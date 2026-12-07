import { z } from "zod";

import {
  WNY_COUNTIES,
  type Award,
  type Buyer,
  type Program,
} from "./contracts";

/**
 * Reads the two federal sources. Both are public, keyless JSON APIs; every
 * response is checked against the shape we expect and refused otherwise.
 */
export type FundingFetch = (
  url: string,
  init: {
    method: "POST";
    headers: Record<string, string>;
    body: string;
    signal: AbortSignal;
  },
) => Promise<Pick<Response, "ok" | "status" | "json">>;

const USASPENDING = "https://api.usaspending.gov/api/v2";
const GRANTS_GOV_SEARCH = "https://api.grants.gov/v1/api/search2";
const TIMEOUT_MS = 45_000;
/** A category list past this many pages means a filter broke. */
const MAX_CATEGORY_PAGES = 10;

const GRANT_TYPES = ["02", "03", "04", "05"] as const;
const CONTRACT_TYPES = ["A", "B", "C", "D"] as const;

async function postJson<Schema extends z.ZodType>(
  fetcher: FundingFetch,
  url: string,
  /** The JSON request body, already serialized. */
  body: string,
  schema: Schema,
): Promise<z.output<Schema>> {
  const response = await fetcher(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`);
  }
  const parsed = schema.safeParse(await response.json());
  if (!parsed.success) {
    throw new Error(`${url} returned an unexpected shape`);
  }
  return parsed.data;
}

/** The current federal fiscal year and the two before it, to today. */
export function fundingWindow(now: Date): { from: string; to: string } {
  const year = now.getUTCFullYear();
  const fiscalYearStart = now.getUTCMonth() >= 9 ? year : year - 1;
  return {
    from: `${fiscalYearStart - 2}-10-01`,
    to: now.toISOString().slice(0, 10),
  };
}

function wnyFilters(
  window: { from: string; to: string },
  awardTypes: readonly string[],
  smallBusinessOnly: boolean,
) {
  return {
    award_type_codes: awardTypes,
    time_period: [{ start_date: window.from, end_date: window.to }],
    recipient_locations: WNY_COUNTIES.map((county) => ({
      country: "USA",
      state: "NY",
      county: county.fips,
    })),
    // Left undefined, JSON.stringify drops the key: every recipient type.
    recipient_type_names: smallBusinessOnly ? ["small_business"] : undefined,
  };
}

const categoryPageSchema = z.object({
  results: z.array(
    z.object({
      code: z.string().nullable(),
      name: z.string().nullable(),
      amount: z.number().nullable(),
      agency_slug: z.string().nullable().optional(),
    }),
  ),
  page_metadata: z.object({ hasNext: z.boolean() }),
});

type CategoryRow = z.output<typeof categoryPageSchema>["results"][number];

async function readCategory(
  fetcher: FundingFetch,
  category: "cfda" | "awarding_agency" | "naics",
  filters: ReturnType<typeof wnyFilters>,
): Promise<CategoryRow[]> {
  const rows: CategoryRow[] = [];
  for (let page = 1; page <= MAX_CATEGORY_PAGES; page += 1) {
    const result = await postJson(
      fetcher,
      `${USASPENDING}/search/spending_by_category/${category}/`,
      JSON.stringify({
        filters,
        limit: 100,
        page,
        spending_level: "transactions",
      }),
      categoryPageSchema,
    );
    rows.push(...result.results);
    if (!result.page_metadata.hasNext) {
      return rows;
    }
  }
  throw new Error(
    `USAspending ${category} returned over ${MAX_CATEGORY_PAGES} pages`,
  );
}

function toPrograms(rows: readonly CategoryRow[]): Program[] {
  return rows.flatMap((row) =>
    row.code && row.name && row.amount !== null && row.amount > 0
      ? [{ code: row.code, name: row.name, amountUsd: row.amount }]
      : [],
  );
}

/** SAM.gov's own search link for active contract opportunities under one NAICS code. */
export function samOpportunitiesUrl(naics: string): string {
  const query = new URLSearchParams({
    index: "opp",
    page: "1",
    sort: "-modifiedDate",
    "sfm[status][is_active]": "true",
    "sfm[serviceClassificationWrapper][naics][0][key]": naics,
  });
  return `https://sam.gov/search/?${query.toString()}`;
}

export async function readWnyPrograms(
  fetcher: FundingFetch,
  window: { from: string; to: string },
): Promise<{ all: Program[]; smallBusiness: Program[] }> {
  const [all, smallBusiness] = await Promise.all([
    readCategory(fetcher, "cfda", wnyFilters(window, GRANT_TYPES, false)),
    readCategory(fetcher, "cfda", wnyFilters(window, GRANT_TYPES, true)),
  ]);
  return { all: toPrograms(all), smallBusiness: toPrograms(smallBusiness) };
}

export async function readWnyBuyers(
  fetcher: FundingFetch,
  window: { from: string; to: string },
): Promise<{ agencies: Buyer[]; industries: Buyer[] }> {
  const filters = wnyFilters(window, CONTRACT_TYPES, true);
  const [agencies, industries] = await Promise.all([
    readCategory(fetcher, "awarding_agency", filters),
    readCategory(fetcher, "naics", filters),
  ]);
  return {
    agencies: agencies.flatMap((row): Buyer[] =>
      row.code && row.name && row.amount !== null && row.amount > 0
        ? [
            {
              code: row.code,
              name: row.name,
              amountUsd: row.amount,
              sourceUrl: row.agency_slug
                ? `https://www.usaspending.gov/agency/${row.agency_slug}`
                : "https://www.usaspending.gov/search",
              openSolicitationsUrl: null,
            },
          ]
        : [],
    ),
    industries: industries.flatMap((row): Buyer[] =>
      row.code && row.name && row.amount !== null && row.amount > 0
        ? [
            {
              code: row.code,
              name: row.name,
              amountUsd: row.amount,
              sourceUrl: "https://www.usaspending.gov/search",
              openSolicitationsUrl: samOpportunitiesUrl(row.code),
            },
          ]
        : [],
    ),
  };
}

const codeName = z
  .object({ code: z.string().nullable(), description: z.string().nullable() })
  .nullable()
  .optional();

const awardPageSchema = z.object({
  results: z.array(
    z.object({
      "Award ID": z.string().nullish(),
      "Recipient Name": z.string().nullish(),
      "Award Amount": z.number().nullish(),
      "Awarding Agency": z.string().nullish(),
      "Awarding Sub Agency": z.string().nullish(),
      Description: z.string().nullish(),
      "Start Date": z.string().nullish(),
      "CFDA Number": z.string().nullish(),
      "Assistance Listing Title": z.string().nullish(),
      NAICS: codeName,
      "Recipient Location": z
        .object({
          city_name: z.string().nullish(),
          county_name: z.string().nullish(),
        })
        .nullable()
        .optional(),
      generated_internal_id: z.string(),
    }),
  ),
});

const AWARD_FIELDS = {
  grant: [
    "Award ID",
    "Recipient Name",
    "Award Amount",
    "Awarding Agency",
    "Awarding Sub Agency",
    "Description",
    "Start Date",
    "CFDA Number",
    "Assistance Listing Title",
    "Recipient Location",
  ],
  contract: [
    "Award ID",
    "Recipient Name",
    "Award Amount",
    "Awarding Agency",
    "Awarding Sub Agency",
    "Description",
    "Start Date",
    "NAICS",
    "Recipient Location",
  ],
} as const;

/** Award descriptions run to thousands of characters; keep the opening. */
function shortDescription(value: string | null): string {
  const text = (value ?? "").replace(/\s+/gu, " ").trim();
  return text.length > 280 ? `${text.slice(0, 279).trimEnd()}…` : text;
}

function titleCaseCounty(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  return value
    .toLowerCase()
    .replace(/\b\p{L}/gu, (letter) => letter.toUpperCase());
}

/** The largest awards to WNY small businesses whose action fell in the window. */
export async function readWnySmallBusinessAwards(
  fetcher: FundingFetch,
  window: { from: string; to: string },
  kind: "grant" | "contract",
  limit: number,
): Promise<Award[]> {
  const result = await postJson(
    fetcher,
    `${USASPENDING}/search/spending_by_award/`,
    JSON.stringify({
      filters: wnyFilters(
        window,
        kind === "grant" ? GRANT_TYPES : CONTRACT_TYPES,
        true,
      ),
      fields: AWARD_FIELDS[kind],
      limit,
      page: 1,
      sort: "Award Amount",
      order: "desc",
    }),
    awardPageSchema,
  );
  return result.results.flatMap((row): Award[] => {
    const id = row["Award ID"];
    const recipient = row["Recipient Name"];
    const amount = row["Award Amount"] ?? null;
    const agency = row["Awarding Agency"];
    if (!id || !recipient || amount === null || !agency) {
      return [];
    }
    const start = row["Start Date"] ?? null;
    const program =
      kind === "grant"
        ? row["CFDA Number"]
          ? {
              code: row["CFDA Number"],
              name: row["Assistance Listing Title"] ?? "",
            }
          : null
        : row.NAICS?.code
          ? { code: row.NAICS.code, name: row.NAICS.description ?? "" }
          : null;
    return [
      {
        id,
        kind,
        recipient,
        city: titleCaseCounty(row["Recipient Location"]?.city_name),
        county: titleCaseCounty(row["Recipient Location"]?.county_name),
        agency,
        subAgency: row["Awarding Sub Agency"] ?? null,
        description: shortDescription(row.Description ?? null),
        amountUsd: amount,
        startDate: start && /^\d{4}-\d{2}-\d{2}$/u.test(start) ? start : null,
        program,
        url: `https://www.usaspending.gov/award/${encodeURIComponent(row.generated_internal_id)}`,
      },
    ];
  });
}

const grantsGovSchema = z.object({
  errorcode: z.number(),
  data: z.object({
    hitCount: z.number(),
    oppHits: z.array(
      z.object({
        id: z.string(),
        number: z.string(),
        title: z.string(),
        agency: z.string().nullable().optional(),
        agencyCode: z.string().nullable().optional(),
        openDate: z.string().nullable().optional(),
        closeDate: z.string().nullable().optional(),
        oppStatus: z.string(),
        cfdaList: z.array(z.string()).optional(),
      }),
    ),
  }),
});

export interface RawOpenCall {
  readonly id: string;
  readonly number: string;
  readonly title: string;
  readonly agency: string;
  readonly status: "posted" | "forecasted";
  readonly openDate: string | null;
  readonly closeDate: string | null;
  readonly assistanceListings: readonly string[];
}

/** Grants.gov writes dates as MM/DD/YYYY. */
export function grantsGovDate(value: string | null | undefined): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/u.exec(value?.trim() ?? "");
  return match ? `${match[3]}-${match[1]}-${match[2]}` : null;
}

/**
 * Posted and forecasted calls that name small businesses (eligibility 23) or
 * anyone (99) as eligible applicants, as Grants.gov classifies them.
 */
export async function readOpenSmallBusinessCalls(
  fetcher: FundingFetch,
): Promise<RawOpenCall[]> {
  const result = await postJson(
    fetcher,
    GRANTS_GOV_SEARCH,
    JSON.stringify({
      rows: 2_000,
      oppStatuses: "forecasted|posted",
      eligibilities: "23|99",
    }),
    grantsGovSchema,
  );
  if (result.errorcode !== 0) {
    throw new Error(`Grants.gov answered error ${result.errorcode}`);
  }
  if (result.data.oppHits.length < result.data.hitCount) {
    throw new Error(
      `Grants.gov returned ${result.data.oppHits.length} of ${result.data.hitCount} calls`,
    );
  }
  return result.data.oppHits.flatMap((hit): RawOpenCall[] =>
    hit.oppStatus === "posted" || hit.oppStatus === "forecasted"
      ? [
          {
            id: hit.id,
            number: hit.number,
            title: hit.title,
            agency: hit.agency ?? hit.agencyCode ?? "",
            status: hit.oppStatus,
            openDate: grantsGovDate(hit.openDate),
            closeDate: grantsGovDate(hit.closeDate),
            assistanceListings: hit.cfdaList ?? [],
          },
        ]
      : [],
  );
}
