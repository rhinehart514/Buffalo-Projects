import { z } from "zod";

/**
 * Places in Buffalo and Western New York where a person can sell what they
 * make, or make it: markets, shops, shared kitchens, studios. Everything we
 * say about one is either quoted from its own page, or what it told us on a
 * day we name. `scripts/check-selling-sources.ts` fetches each page and fails
 * when a quote or a contact is no longer there.
 */
export const SELLING_KINDS = ["market", "shop", "kitchen", "studio"] as const;
export type SellingKind = (typeof SELLING_KINDS)[number];

export const SELLING_KIND_LABELS: Record<SellingKind, string> = {
  market: "Market",
  shop: "Shop",
  kitchen: "Shared kitchen",
  studio: "Studio or workshop",
};

/** What a person makes, as far as a place's own words name it. */
export const SELLING_MAKES = ["food", "farm", "crafts", "art"] as const;
export type SellingMake = (typeof SELLING_MAKES)[number];

export const SELLING_MAKE_LABELS: Record<SellingMake, string> = {
  food: "Food",
  farm: "Farm goods",
  crafts: "Crafts",
  art: "Art",
};

export const SELLING_FACT_FIELDS = [
  "takes",
  "who",
  "cost",
  "dates",
  "how",
] as const;
export type SellingFactField = (typeof SELLING_FACT_FIELDS)[number];

export const SELLING_FACT_LABELS: Record<SellingFactField, string> = {
  takes: "What it takes",
  who: "Who can sell",
  cost: "Cost",
  dates: "Dates",
  how: "How to apply",
};

/** What a place can say. When it says none of these, its status is "doesnt-say". */
export const SELLING_ANSWERS = ["taking", "later", "not-now"] as const;
export const SELLING_STATUSES = [...SELLING_ANSWERS, "doesnt-say"] as const;
export type SellingStatus = (typeof SELLING_STATUSES)[number];

/** Someone who told us, by what they do there. Never a name: the repo is public. */
export const TOLD_ROLES = [
  "owner",
  "manager",
  "organizer",
  "staff",
  "volunteer",
] as const;

/** How long something a place told us counts, unless its own window closes sooner. */
export const TOLD_COUNTS_DAYS = 45;

const httpsUrl = z
  .url()
  .max(2000)
  .refine(
    (value) => new URL(value).protocol === "https:",
    "Use an https link.",
  );

const isoDay = z.iso.date();

const EMAIL = /\S@\S+\.\S/u;
const PHONE = /(?:\d[\s().-]*){7,}/u;
const HONORIFIC = /\b(?:mr|mrs|ms|mx|miss|dr)\b\.?/iu;

export const sellingSourceSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("page"),
      /** Copied word for word from `url`; the source check looks for it. */
      quote: z.string().trim().min(8).max(400),
      url: httpsUrl,
      /** The day a person or the source check last found the quote on the page. */
      checkedAt: isoDay,
    })
    .strict(),
  z
    .object({
      kind: z.literal("told"),
      channel: z.enum(["phone", "email", "in-person"]),
      on: isoDay,
      /** The words said, without who said them. */
      words: z
        .string()
        .trim()
        .min(8)
        .max(400)
        .refine(
          (words) =>
            !EMAIL.test(words) && !PHONE.test(words) && !HONORIFIC.test(words),
          "Leave out names, emails and phone numbers: this repo is public.",
        ),
      role: z.enum(TOLD_ROLES),
    })
    .strict(),
]);
export type SellingSource = z.infer<typeof sellingSourceSchema>;

/**
 * The season some words are about, and the last day they count. After it they
 * are shown as what the place said about that season, never as today's answer.
 */
const seasonSchema = z
  .object({ label: z.string().trim().min(4).max(40), until: isoDay })
  .strict()
  .nullable()
  .default(null);

const statement = {
  /** Our plain restatement; never says more than the source. */
  text: z.string().trim().min(1).max(200),
  season: seasonSchema,
  source: sellingSourceSchema,
};

export const sellingFactSchema = z
  .object({ field: z.enum(SELLING_FACT_FIELDS), ...statement })
  .strict()
  .superRefine((fact, context) => {
    checkYears(fact, fact.season?.until ?? null, context);
  });
export type SellingFact = z.infer<typeof sellingFactSchema>;

export const sellingAnswerSchema = z
  .object({
    status: z.enum(SELLING_ANSWERS),
    /** The last day to apply, only when stated as a date. */
    deadline: isoDay.nullable().default(null),
    /** The day it starts taking applications, only when stated as a date. */
    opensAt: isoDay.nullable().default(null),
    ...statement,
  })
  .strict()
  .superRefine((answer, context) => {
    if (answer.opensAt && answer.status !== "later") {
      context.addIssue({
        code: "custom",
        path: ["opensAt"],
        message: "Only an answer that opens later carries an opening date.",
      });
    }
    if (answer.deadline && answer.status === "not-now") {
      context.addIssue({
        code: "custom",
        path: ["deadline"],
        message: "A place that isn't taking anyone has no deadline.",
      });
    }
    if (answer.opensAt && answer.deadline && answer.opensAt > answer.deadline) {
      context.addIssue({
        code: "custom",
        path: ["opensAt"],
        message: "It opens on or before its deadline.",
      });
    }
    checkYears(
      answer,
      answer.season?.until ?? answer.deadline ?? null,
      context,
    );
  });
export type SellingAnswer = z.infer<typeof sellingAnswerSchema>;

/** Every year some words name: "2026-27", "1/31/27" and "2027" all count. */
export function yearsNamed(text: string): number[] {
  return [
    ...[
      ...text.matchAll(/(?<!\d)(20\d\d)(?:\s?[-–/]\s?(\d\d)(?!\d))?/gu),
    ].flatMap(([, first, second]) => [
      Number(first),
      ...(second ? [2000 + Number(second)] : []),
    ]),
    ...[...text.matchAll(/\b\d{1,2}\/\d{1,2}\/(\d\d)\b(?!\d)/gu)].map(
      ([, year]) => 2000 + Number(year),
    ),
  ];
}

/** Words that name a year stop counting by the end of the last year they name. */
function checkYears(
  said: { text: string; source: SellingSource },
  until: string | null,
  context: z.RefinementCtx,
) {
  const words =
    said.source.kind === "page" ? said.source.quote : said.source.words;
  const years = yearsNamed(`${said.text} ${words}`);
  if (years.length === 0) {
    return;
  }
  const last = Math.max(...years);
  if (!until || Number(until.slice(0, 4)) > last) {
    context.addIssue({
      code: "custom",
      path: ["season"],
      message: `These words are about ${last}: give the season, ending in ${last} or before.`,
    });
  }
}

const contactSource = { url: httpsUrl, checkedAt: isoDay };

/** The place's published business line or general address, never one person's. */
export const sellingContactSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("phone"),
      value: z
        .string()
        .regex(/^\(\d{3}\) \d{3}-\d{4}$/u, "Use (716) 555-0100."),
      ...contactSource,
    })
    .strict(),
  z
    .object({ kind: z.literal("email"), value: z.email(), ...contactSource })
    .strict(),
]);
export type SellingContact = z.infer<typeof sellingContactSchema>;

export const sellingPlaceSchema = z
  .object({
    id: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]{1,80}$/u, "Use a lowercase-with-dashes id."),
    name: z.string().trim().min(1).max(160),
    kind: z.enum(SELLING_KINDS),
    towns: z.array(z.string().trim().min(2).max(60)).min(1).max(6),
    /** Empty when its pages don't say what it takes. */
    makes: z.array(z.enum(SELLING_MAKES)).max(SELLING_MAKES.length),
    summary: z.string().trim().min(1).max(240),
    /** The page to apply on or read first, one we quote. */
    applyUrl: httpsUrl.nullable(),
    contacts: z.array(sellingContactSchema).max(2),
    /** What it says about new makers. None: its page doesn't say. */
    answers: z.array(sellingAnswerSchema).max(8),
    facts: z.array(sellingFactSchema).min(1).max(12),
  })
  .strict()
  .superRefine((place, context) => {
    const issue = (path: string, message: string) => {
      context.addIssue({ code: "custom", path: [path], message });
    };
    const pages = [...place.answers, ...place.facts].flatMap(({ source }) =>
      source.kind === "page" ? [source.url] : [],
    );
    if (pages.length === 0) {
      issue("facts", "Every place quotes at least one of its own pages.");
    }
    if (place.applyUrl && !pages.includes(place.applyUrl)) {
      issue("applyUrl", "Send people to a page we quote.");
    }
    if (
      place.makes.length > 0 &&
      !place.facts.some((fact) => fact.field === "takes")
    ) {
      issue("makes", "Say what it takes only with its own words for it.");
    }
    const once = (path: string, values: readonly string[]) => {
      if (new Set(values).size !== values.length) {
        issue(path, "List each one once.");
      }
    };
    once("towns", place.towns);
    once("makes", place.makes);
    once(
      "contacts",
      place.contacts.map((contact) => contact.kind),
    );
  });
export type SellingPlace = z.infer<typeof sellingPlaceSchema>;

export const sellingCatalogSchema = z
  .array(sellingPlaceSchema)
  .superRefine((places, context) => {
    const seen = new Set<string>();
    places.forEach((place, index) => {
      if (seen.has(place.id)) {
        context.addIssue({
          code: "custom",
          path: [index, "id"],
          message: `Duplicate id ${place.id}.`,
        });
      }
      seen.add(place.id);
    });
  });
