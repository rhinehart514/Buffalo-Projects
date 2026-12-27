import { cappedLimit } from "@buffalo/schema";
import { z } from "zod";

import {
  getSellingPlace,
  listSellingPlaces,
  SELLING_PATH,
  sellingCheckedAt,
  sellingPlacePath,
  type PlaceToday,
} from "./catalog";
import {
  SELLING_FACT_FIELDS,
  SELLING_FACT_LABELS,
  SELLING_KIND_LABELS,
  SELLING_KINDS,
  SELLING_MAKE_LABELS,
  SELLING_MAKES,
  SELLING_STATUSES,
  sellingSourceSchema,
  type SellingFact,
  type SellingPlace,
} from "./contracts";
import { aboutLine, statusLine } from "./display";

import { means } from "@/kernel/shape";
import { agentPageUrl } from "@/lib/publicPages";
import { closestWords, matchesWords } from "@/lib/wordMatch";
import { todayIso } from "@/time/buffaloDate";

/** One search, read the same way by the MCP tool and the JSON API. */
export const sellingSearchSchema = z
  .object({
    query: z
      .string()
      .trim()
      .max(200)
      .optional()
      .describe("Words to match, such as candles or consignment."),
    makes: z
      .enum(SELLING_MAKES)
      .optional()
      .describe(
        "Only places whose own page takes this; makesNotStated counts the ones that don't say.",
      ),
    kind: z
      .enum(SELLING_KINDS)
      .optional()
      .describe("kitchen: a shared kitchen."),
    town: means("town", z.string().trim().min(1).max(60))
      .optional()
      .describe("Such as Buffalo or East Aurora."),
    status: z
      .enum(SELLING_STATUSES)
      .optional()
      .describe(
        "taking: new makers now. later: says when it opens. not-now: closed or full. doesnt-say: ask it.",
      ),
    // Ten is about 20K characters; total says how many more there are.
    limit: cappedLimit(50, 10),
    placeId: means("place", z.string().trim().min(1).max(200))
      .optional()
      .describe(
        "Load this one place: its id or page URL. Other inputs are ignored.",
      ),
  })
  .strict();
export type SellingSearchInput = z.input<typeof sellingSearchSchema>;
type Filters = Pick<
  SellingSearchInput,
  "query" | "makes" | "kind" | "town" | "status"
>;

const statementSchema = z.object({
  text: z.string(),
  source: sellingSourceSchema,
});

const agentPlaceSchema = z.object({
  id: means("place", z.string()),
  name: z.string(),
  kind: z.enum(SELLING_KINDS),
  towns: z.array(means("town", z.string())),
  makes: z
    .array(z.enum(SELLING_MAKES))
    .describe("Empty when its page doesn't say what it takes."),
  summary: z.string(),
  status: z.enum(SELLING_STATUSES),
  statusText: z.string(),
  statusSource: sellingSourceSchema.nullable(),
  deadline: means("deadline", z.iso.date()).nullable(),
  opensAt: z.iso.date().nullable(),
  askThem: z
    .array(
      z.object({
        kind: z.enum(["phone", "email"]),
        value: z.string(),
        url: z.url(),
        checkedAt: z.iso.date(),
      }),
    )
    .describe("Its published business phone or general address."),
  applyUrl: z.url().nullable(),
  facts: z.array(
    statementSchema.extend({
      field: z.enum(SELLING_FACT_FIELDS),
      season: z.string().nullable(),
    }),
  ),
  earlier: z
    .array(statementSchema.extend({ about: z.string() }))
    .describe(
      "What it said about a season that is over. Never today's answer.",
    ),
  url: z.url(),
  checkedAt: z.iso.date(),
});

export const sellingSearchOutputSchema = z.object({
  places: z.array(agentPlaceSchema),
  total: z.number().int().min(0),
  makesNotStated: z
    .number()
    .int()
    .min(0)
    .nullable()
    .describe("With makes: how many more don't say what they take."),
  relaxed: z
    .object({
      droppedTown: z.string().optional(),
      droppedWords: z.string().optional(),
      keptWords: z.string().optional(),
      note: z.string(),
    })
    .nullable()
    .describe("Set when nothing matched everything asked: what was left out."),
  checkedAt: z.iso.date().nullable(),
  url: z.url(),
  guidance: z.string(),
  place: agentPlaceSchema
    .nullable()
    .optional()
    .describe("With placeId: that place, or null when unknown."),
});
export type SellingSearchOutput = z.infer<typeof sellingSearchOutputSchema>;

const GUIDANCE =
  "Every fact carries its source: words quoted from the place's own page on checkedAt, or what the place told us on a day we name. Repeat only what they say. doesnt-say means its page doesn't say: tell the person to ask it, through askThem. Never present anything under earlier as current. The place decides who gets in; never say a person qualifies, and don't pick one for them.";

/** The words a search looks through: the page's own list and the tool alike. */
export function sellingSearchFields(
  place: Pick<PlaceToday, "name" | "kind" | "towns" | "makes" | "summary"> & {
    readonly facts: readonly Pick<SellingFact, "field" | "text" | "source">[];
  },
): string[] {
  return [
    place.name,
    SELLING_KIND_LABELS[place.kind],
    ...place.towns,
    ...place.makes.map((make) => SELLING_MAKE_LABELS[make]),
    place.summary,
    ...place.facts.flatMap(({ field, text, source }) => [
      SELLING_FACT_LABELS[field],
      text,
      source.kind === "page" ? source.quote : source.words,
    ]),
  ];
}

function matchesSellingWords(place: PlaceToday, query: string): boolean {
  return matchesWords(sellingSearchFields(place), query);
}

const townKey = (town: string) =>
  town
    .toLocaleLowerCase("en-US")
    .replace(/,?\s+(?:ny|new york)$/u, "")
    .trim();

function inTown(place: PlaceToday, town: string): boolean {
  return place.towns.some((name) => townKey(name) === townKey(town));
}

interface Found {
  readonly places: readonly PlaceToday[];
  readonly makesNotStated: number | null;
  readonly relaxed: SellingSearchOutput["relaxed"];
}

/** The places that match, or the closest ones with what was left out to find them. */
async function findPlaces(
  { query, makes, kind, town, status }: Filters,
  listed: readonly PlaceToday[],
): Promise<Found> {
  const ofKind = listed.filter(
    (place) =>
      (!kind || place.kind === kind) && (!status || place.status === status),
  );
  const makesIt = (place: PlaceToday) => !makes || place.makes.includes(makes);
  const here = town ? ofKind.filter((place) => inTown(place, town)) : ofKind;
  const droppedTown =
    town && !here.some(makesIt) && ofKind.some(makesIt) ? town : undefined;
  const near = droppedTown ? ofKind : here;
  const pool = near.filter(makesIt);
  const finish = (
    text: string,
    places: readonly PlaceToday[],
    words: { droppedWords?: string; keptWords?: string } = {},
  ): Found => {
    const notes = [
      droppedTown &&
        `Nothing matching is listed in ${droppedTown}, so these are in other towns.`,
      words.droppedWords &&
        (words.keptWords
          ? `No place matches every word; these match "${words.keptWords}".`
          : "No place matches those words; these pass the other filters."),
    ].filter(Boolean);
    return {
      places,
      makesNotStated: makes
        ? near.filter(
            (place) =>
              place.makes.length === 0 && matchesSellingWords(place, text),
          ).length
        : null,
      relaxed: notes.length
        ? {
            droppedTown,
            ...words,
            note: notes.join(" "),
          }
        : null,
    };
  };
  const matching = (text: string) =>
    pool.filter((place) => matchesSellingWords(place, text));
  const exact = matching(query ?? "");
  if (!query || exact.length > 0 || pool.length === 0) {
    return finish(query ?? "", exact);
  }
  const closest = await closestWords(query, (text) => matching(text).length);
  return closest
    ? finish(closest.kept, matching(closest.kept), {
        droppedWords: closest.dropped,
        keptWords: closest.kept,
      })
    : finish("", pool, { droppedWords: query });
}

function agentPlace(place: PlaceToday): z.infer<typeof agentPlaceSchema> {
  return {
    id: place.id,
    name: place.name,
    kind: place.kind,
    towns: place.towns,
    makes: place.makes,
    summary: place.summary,
    status: place.status,
    statusText: statusLine(place),
    statusSource: place.answer?.source ?? null,
    deadline: place.answer?.deadline ?? null,
    opensAt: place.answer?.opensAt ?? null,
    askThem: place.contacts,
    applyUrl: place.applyUrl,
    facts: place.facts.map(({ field, text, season, source }) => ({
      field,
      text,
      season: season?.label ?? null,
      source,
    })),
    earlier: place.earlier.map((said) => ({
      text: said.text,
      about: aboutLine(said),
      source: said.source,
    })),
    url: agentPageUrl(sellingPlacePath(place.id)),
    checkedAt: place.checkedAt,
  };
}

/** An id, or the address of the place's page here. */
function placeIdFrom(value: string): string {
  const path = value.split(/[?#]/u)[0] ?? "";
  return path.split("/").filter(Boolean).at(-1) ?? value;
}

export async function searchSellingPlaces(
  input: SellingSearchInput,
  {
    today = todayIso(),
    places,
  }: { today?: string; places?: readonly SellingPlace[] } = {},
): Promise<SellingSearchOutput> {
  const { limit, placeId, ...filters } = sellingSearchSchema.parse(input);
  const base = {
    url: agentPageUrl(SELLING_PATH),
    guidance: GUIDANCE,
  };
  if (placeId) {
    const place = getSellingPlace(placeIdFrom(placeId), today, places);
    return {
      ...base,
      places: [],
      total: place ? 1 : 0,
      makesNotStated: null,
      relaxed: null,
      checkedAt: place?.checkedAt ?? null,
      place: place ? agentPlace(place) : null,
    };
  }
  const listed = listSellingPlaces(today, places);
  const found = await findPlaces(filters, listed);
  return {
    ...base,
    places: found.places.slice(0, limit).map(agentPlace),
    total: found.places.length,
    makesNotStated: found.makesNotStated,
    relaxed: found.relaxed,
    checkedAt: sellingCheckedAt(listed),
  };
}
