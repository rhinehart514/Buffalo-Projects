import { z } from "zod";

import type { SocrataClient } from "./socrata";
import { cleanText, socrataText } from "./socrataRow";
import {
  ARTS_AWARDS,
  socrataRecordUrl,
  soqlString,
  WNY_COUNTIES,
  wnyCounty,
} from "./sources";
import type { TimedRead } from "./timedRead";

import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { matchesWords } from "@/lib/wordMatch";

/** State arts council grants to Western New York, one row per grant. */

export const ARTS_AWARDS_PATH = "/funding/arts";
export const ARTS_AWARDS_TOOL = "search_arts_awards";

export const artsAwardSchema = z.object({
  year: z.number().int(),
  grantee: z.string().describe("The organization the grant was paid to"),
  city: z.string().nullable(),
  county: z.enum(WNY_COUNTIES),
  program: z.string(),
  category: z.string(),
  project: z.string().nullable(),
  forAnArtist: z
    .boolean()
    .describe(
      "true: the grant backed one artist's project through the grantee; the artist's name is left out",
    ),
  amountUsd: z.number(),
  recordUrl: z.url(),
});
export type ArtsAward = z.infer<typeof artsAwardSchema>;

export interface ArtsAwardsRead {
  awards: ArtsAward[];
  checkedAt: string;
  updatedAt: string | null;
}

export const artsAwardsSchema = z.object({
  coverage: z.object({
    area: z.literal("Western New York"),
    source: z.object({
      name: z.string(),
      publisher: z.string(),
      url: z.url(),
      ok: z.boolean(),
      checkedAt: z.iso.datetime().nullable(),
      updatedAt: z.iso.datetime().nullable(),
    }),
    years: z.object({ from: z.number(), to: z.number() }).nullable(),
    page: z.url(),
    license: z.string(),
    note: z.string(),
  }),
  total: z.number().int(),
  totalUsd: z.number(),
  awards: z.array(artsAwardSchema),
});
export type ArtsAwards = z.infer<typeof artsAwardsSchema>;

const AwardRow = z.object({
  grant_year: z.coerce.number().int(),
  grantee: z.string(),
  city: socrataText,
  county: socrataText,
  program: socrataText,
  category: socrataText,
  project_title: socrataText,
  grant_amount: z.coerce.number(),
});
const FIELDS = [
  "grant_year",
  "grantee",
  "city",
  "county",
  "program",
  "category",
  "project_title",
  "grant_amount",
] as const;
/** About 2,800 rows since 2003; reaching this means the filter broke. */
const MAX_ROWS = 10_000;

/** Grants that back one person, whose name the council writes in the title. */
const FOR_AN_ARTIST =
  /support for artists|independent projects|translation|guest editors|apprenticeship|(?:artist|composer|dance) commissions/iu;

/** "Jane Doe: Lake Songs" as "Lake Songs"; null when a name could remain. */
function withoutArtist(title: string, category: string): string | null {
  const parts = /^(.{3,60}?)(?::| -) (.+)$/u.exec(title);
  const [, name = "", project = ""] = parts ?? [];
  const nameWords = name.split(/[^\p{L}\p{M}�]+/u).filter(Boolean);
  const repeated = nameWords.some(
    (word) =>
      word.length > 1 && project.toLowerCase().includes(word.toLowerCase()),
  );
  return project &&
    !repeated &&
    /support for artists/iu.test(category) &&
    nameWords.length > 1
    ? project
    : null;
}

export function artsAward(row: z.output<typeof AwardRow>): ArtsAward | null {
  const county = wnyCounty(row.county);
  const grantee = cleanText(row.grantee);
  if (!county || !grantee) {
    return null;
  }
  const program = cleanText(row.program) ?? "Not stated";
  const category = cleanText(row.category) ?? "Not stated";
  const title = cleanText(row.project_title);
  const forAnArtist =
    /individual artists/iu.test(program) || FOR_AN_ARTIST.test(category);
  const filters = {
    grantee: row.grantee,
    grant_year: String(row.grant_year),
    grant_amount: String(row.grant_amount),
    $select: FIELDS.filter(
      (field) => !(forAnArtist && field === "project_title"),
    ).join(","),
  };
  return {
    year: row.grant_year,
    grantee,
    city: cleanText(row.city),
    county,
    program,
    category,
    project: forAnArtist && title ? withoutArtist(title, category) : title,
    forAnArtist,
    amountUsd: row.grant_amount,
    recordUrl: socrataRecordUrl(
      ARTS_AWARDS.id,
      row.program ? { ...filters, program: row.program } : filters,
    ),
  };
}

export async function loadArtsAwards(
  client: SocrataClient,
  read: TimedRead,
): Promise<ArtsAwardsRead> {
  const { value, checkedAt } = await read(
    [ARTS_AWARDS.id, "wny"],
    86_400,
    async () => {
      const [rows, updatedAt] = await Promise.all([
        client.select(
          ARTS_AWARDS.id,
          {
            select: FIELDS,
            where: `county in(${WNY_COUNTIES.map(soqlString).join(",")})`,
            order: "grant_year DESC, grantee, grant_amount DESC",
            limit: MAX_ROWS,
          },
          AwardRow,
        ),
        client.rowsUpdatedAt(ARTS_AWARDS.id).catch(() => null),
      ]);
      if (rows.length === 0 || rows.length === MAX_ROWS) {
        throw new Error(`Arts awards returned ${rows.length} rows`);
      }
      return { awards: rows.flatMap((row) => artsAward(row) ?? []), updatedAt };
    },
  );
  return { ...value, checkedAt };
}

export interface ArtsAwardsQuery {
  query?: string | undefined;
  county?: string | undefined;
  sinceYear?: number | undefined;
  forArtists?: boolean | undefined;
  limit: number;
}

export function searchArtsAwards(
  read: ArtsAwardsRead | null,
  { query, county, sinceYear, forArtists, limit }: ArtsAwardsQuery,
  optedOut: (name: string) => boolean,
): ArtsAwards {
  const all = read?.awards ?? [];
  const found = all.filter(
    (award) =>
      !optedOut(award.grantee) &&
      (!county || award.county === county) &&
      (!sinceYear || award.year >= sinceYear) &&
      (!forArtists || award.forAnArtist) &&
      (!query ||
        matchesWords(
          [
            award.grantee,
            award.city,
            award.county,
            award.program,
            award.category,
            award.project,
            String(award.year),
          ],
          query,
        )),
  );
  const years = all.map(({ year }) => year);
  return {
    coverage: {
      area: "Western New York",
      source: {
        name: ARTS_AWARDS.name,
        publisher: ARTS_AWARDS.publisher,
        url: ARTS_AWARDS.url,
        ok: read !== null,
        checkedAt: read?.checkedAt ?? null,
        updatedAt: read?.updatedAt ?? null,
      },
      years: years.length
        ? { from: Math.min(...years), to: Math.max(...years) }
        : null,
      page: `${PUBLIC_SITE_URL}${ARTS_AWARDS_PATH}`,
      license:
        "New York State open data terms: https://data.ny.gov/download/77gx-ii52/application/pdf",
      note: read
        ? "Grants the council already made to organizations in the eight Western New York counties. Many grants to artists are paid through an organization, so its county may not be the artist's. Past grants say nothing about who will get the next one."
        : "The state's arts grants did not answer. An empty list here does not mean there were no grants; try again later.",
    },
    total: found.length,
    totalUsd: found.reduce((sum, { amountUsd }) => sum + amountUsd, 0),
    awards: found.slice(0, limit),
  };
}
