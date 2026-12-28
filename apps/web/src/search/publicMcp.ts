import "server-only";

import { cappedLimit } from "@buffalo/schema";
import { z } from "zod";

import { publicSearchItems } from "./data";
import { eventTimePresentation } from "./eventPresentation";
import {
  NO_JEV,
  publicSearchJev,
  searchPublicMap,
  type PublicSearchJev,
} from "./publicSearchJev";
import { eventFits, parseRequest, type ParsedRequest } from "./requestReading";
import {
  ClarificationAnswersSchema,
  INTENT_REMOVABLE_CRITERIA,
  PublicMapLayerSchema,
  PublicSearchResponseSchema,
  type PublicSearchResult,
} from "./searchContract";
import type { PublicMapItem, PublicMapLayer } from "./types";

import { answerRequest, listsFor } from "@/intent/answer";
import { readingSchema, type Reading } from "@/intent/contracts";
import { listIn, townsOf, type Shelf } from "@/intent/match";
import { readRequest } from "@/intent/read";
import { readBuffaloRows } from "@/intent/readRows";
import { answerSchema, viewAnswer } from "@/intent/view";
import type { RequestWindow } from "@/intent/when";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { readBuffaloNowProjection } from "@/queries/buffaloNow";
import { addDays, todayIso } from "@/time/buffaloDate";

export { parseRequest } from "./requestReading";

export const findWhatMattersInputSchema = z
  .object({
    request: z
      .string()
      .trim()
      .min(1)
      .max(240)
      .describe(
        "What the person wants in Buffalo or Western New York, in their own words.",
      ),
    kinds: z
      .array(PublicMapLayerSchema)
      .min(1)
      .max(3)
      .transform((kinds) => [...new Set(kinds)])
      .optional()
      .describe(
        "Only when the person asks for just jobs, events, or the places connected to them.",
      ),
    clarified: ClarificationAnswersSchema.optional().describe(
      'Answers to an earlier clarification, keyed by its id, such as {"workMode": "remote"}. Each is applied as an explicit filter.',
    ),
    limit: cappedLimit(12, 6).describe(
      "Organizations, events and places: default 6, most 12.",
    ),
  })
  .strict();

/**
 * The public search response, with every path made an absolute URL on the
 * site, plus the boundaries an agent must respect.
 */
export const findWhatMattersOutputSchema = PublicSearchResponseSchema.omit({
  query: true,
  layers: true,
  // The map's own reading of time and "free"; this tool reports `when` and
  // `relaxed` in its own words, and only the ranker's filters are relaxed.
  when: true,
  free: true,
}).extend({
  relaxations: z.array(
    PublicSearchResponseSchema.shape.relaxations.element.extend({
      id: z.enum(INTENT_REMOVABLE_CRITERIA),
    }),
  ),
  request: z.string(),
  when: z
    .object({ from: z.string(), to: z.string(), label: z.string() })
    .nullable()
    .optional()
    .describe(
      'The Buffalo dates read from words such as "tonight" or "this weekend"; events outside them are left out. Null when no time was named.',
    ),
  topics: z
    .array(z.string())
    .optional()
    .describe(
      'Event topics read, as search_events files them. Each event is in every one, or in any when joined by "or".',
    ),
  relaxed: z
    .object({ dropped: z.string(), note: z.string() })
    .nullable()
    .optional()
    .describe(
      "Set when nothing matched it all and `results` answer an easier request: what was let go, and what to tell the person.",
    ),
  understood: readingSchema
    .nullable()
    .optional()
    .describe("What the words were read as. Null when `kinds` was given."),
  answer: answerSchema
    .nullable()
    .optional()
    .describe(
      "Tell the person `say`. Covers every kind; `results` holds only jobs and events.",
    ),
  boundaries: z.object({
    sourceOwnership: z.string(),
    freshness: z.string(),
    privacy: z.string(),
  }),
});

export type FindWhatMattersInput = z.input<typeof findWhatMattersInputSchema>;

/** One result per repeating event: its first date that fits the request. */
function nextOfEach(items: readonly PublicMapItem[]): PublicMapItem[] {
  const first = new Map<string, PublicMapItem>();
  for (const item of items) {
    const key =
      item.kind === "event"
        ? [item.title, item.organization, item.locationLabel]
            .join("\u0000")
            .toLocaleLowerCase()
        : item.id;
    const known = first.get(key);
    if (!known || (item.date && (!known.date || item.date < known.date))) {
      first.set(key, item);
    }
  }
  return [...first.values()];
}

/**
 * When an events request finds nothing: what to let go of, a step at a time,
 * and how to say so. The words go first, then the topics a request may only
 * partly mean, then the dates.
 */
function* easier(
  parsed: ParsedRequest,
  today: string,
): Generator<{ parsed: ParsedRequest; dropped: string; note: string }> {
  const words = parsed.query.replace(/^events\s*/u, "");
  const when = parsed.window ? ` ${parsed.window.label}` : "";
  const about = parsed.topics.length ? `${parsed.topics.join(", ")} ` : "";
  const later: RequestWindow = {
    from: today,
    to: addDays(today, 366),
    label: "from today on",
  };
  let current = parsed;
  // What went in an earlier step is still missing from every later one.
  let also = "";
  if (words && parsed.window) {
    yield {
      parsed: { ...parsed, window: later },
      dropped: parsed.window.label,
      note: `No ${about}event${when} mentions "${words}", so these are ones that do on other dates. Say so: they fall outside the dates asked for.`,
    };
  }
  if (words && (parsed.window || parsed.topics.length)) {
    also = ` None mentions "${words}".`;
    current = { ...current, query: "events" };
    yield {
      parsed: current,
      dropped: words,
      note: `No event${when} mentions "${words}", so these are the ${about}events${when} without it.`,
    };
  }
  if (current.topics.length > 1 && current.topics.includes("free")) {
    const topics = current.topics.filter((topic) => topic !== "free");
    current = { ...current, topics };
    yield {
      parsed: current,
      dropped: "free",
      note: `No ${topics.join(", ")} event${when} says it is free, so these are the ones listed${when}. Say so: the organizer's page has the price.${also}`,
    };
    also = ` None says it is free.${also}`;
  }
  if (current.topics.length > 1 && !current.anyTopic) {
    current = { ...current, anyTopic: true };
    yield {
      parsed: current,
      dropped: "all topics at once",
      note: `No event${when} is filed under all of ${current.topics.join(", ")}, so these are in any of them.${also}`,
    };
  }
  if (current.topics.length && current.window) {
    current = {
      ...current,
      window: later,
    };
    yield {
      parsed: current,
      dropped: parsed.window?.label ?? "",
      note: `No ${about}event is listed${when}, so these are the next ones after today. Say so: they fall outside the dates asked for.${also}`,
    };
  }
}
export type FindWhatMattersOutput = z.infer<typeof findWhatMattersOutputSchema>;

export interface FindWhatMattersDependencies {
  getItems?: () => readonly PublicMapItem[] | Promise<readonly PublicMapItem[]>;
  /** Everything open, as rows. Items handed in without their rows are searched alone. */
  getShelf?: (now: Date) => Shelf | Promise<Shelf>;
  jev?: PublicSearchJev;
  siteUrl?: string;
  /** Today in Buffalo; tests pin it. */
  today?: () => string;
  /** The moment asked, so an event that already ended today is left out. */
  now?: Date;
}

function absoluteUrl(value: string | null, siteUrl: string): string | null {
  if (!value) {
    return null;
  }
  try {
    return new URL(value, siteUrl).toString();
  } catch {
    return null;
  }
}

function withAbsoluteUrls(
  result: PublicSearchResult,
  siteUrl: string,
): PublicSearchResult {
  if (result.kind !== "organization") {
    return { ...result, detailPath: absoluteUrl(result.detailPath, siteUrl) };
  }
  return {
    ...result,
    path: absoluteUrl(result.path, siteUrl),
    postings: result.postings.map((posting) => ({
      ...posting,
      detailPath:
        absoluteUrl(posting.detailPath, siteUrl) ?? posting.detailPath,
      sourceUrl: absoluteUrl(posting.sourceUrl, siteUrl),
    })),
  };
}

/** What each reading looks through here. Money, places and steps are only in `answer`. */
const LAYERS: Readonly<
  Partial<Record<Reading["want"], readonly PublicMapLayer[]>>
> = {
  job: ["job"],
  event: ["event"],
  meet: ["event"],
  organization: ["job", "event", "place"],
  unclear: ["job", "event", "place"],
};

/** Only the openings these filters keep, so no other is offered as a match. */
function onlyOpenings(
  items: readonly PublicMapItem[],
  paths: ReadonlySet<string>,
): PublicMapItem[] {
  return items.flatMap((item) => {
    if (item.kind !== "job") {
      return [item];
    }
    const openings = (item.openings ?? []).filter(({ detailPath }) =>
      paths.has(detailPath),
    );
    return openings.length ? [{ ...item, openings }] : [];
  });
}

export async function findWhatMatters(
  rawInput: FindWhatMattersInput,
  dependencies: FindWhatMattersDependencies = {},
): Promise<FindWhatMattersOutput> {
  const input = findWhatMattersInputSchema.parse(rawInput);
  const getItems =
    dependencies.getItems ??
    (async () => publicSearchItems(await readBuffaloNowProjection()));
  const siteUrl = dependencies.siteUrl ?? PUBLIC_SITE_URL;
  const today = (dependencies.today ?? todayIso)();
  const now = dependencies.now ?? new Date();
  const getShelf =
    dependencies.getShelf ??
    (dependencies.getItems ? undefined : readBuffaloRows);
  const shelf = input.kinds ? undefined : await getShelf?.(now);
  const understood = shelf
    ? readRequest(input.request, { today, towns: townsOf(shelf) })
    : null;
  const answer =
    shelf && understood ? answerRequest(understood, shelf, today) : null;
  const readLayers = understood ? (LAYERS[understood.want] ?? []) : undefined;
  let parsed = parseRequest(
    input.request,
    input.kinds ?? (readLayers?.length === 1 ? readLayers : undefined),
    today,
  );
  const layers: PublicMapLayer[] = [
    ...(input.kinds ??
      (readLayers?.length ? readLayers : undefined) ??
      (parsed.eventsOnly ? ["event"] : ["job", "event", "place"])),
  ];
  let everything = (await getItems()).filter(
    (item) => eventTimePresentation(item, now)?.state !== "earlier",
  );
  if (readLayers && !readLayers.length) {
    everything = [];
  }
  const wanted =
    shelf && understood?.want === "job" ? listsFor(understood)[0] : undefined;
  if (shelf && wanted && Object.keys(wanted.fil).length) {
    everything = onlyOpenings(
      everything,
      new Set(
        answer?.exact
          ? listIn(shelf, "job", wanted.fil, today).map(
              (i) => shelf.jobs[i]![16],
            )
          : [],
      ),
    );
  }
  const jev = everything.length
    ? (dependencies.jev ?? publicSearchJev("public-mcp-find"))
    : NO_JEV;
  // Parsing drops the response's own query and layers for the output shape.
  const search = (request: ParsedRequest, jev: PublicSearchJev) =>
    searchPublicMap(
      {
        query: request.query,
        history: [],
        layers,
        limit: input.limit,
        clarified: input.clarified ?? {},
      },
      nextOfEach(everything.filter((item) => eventFits(item, request))),
      jev,
      now,
    );
  let response = await search(parsed, jev);
  if (!response.results.length && wanted && everything.length) {
    // The rules already chose these; the words that found them need not be in each one.
    response = await search({ ...parsed, query: "jobs" }, NO_JEV);
  }
  let relaxed: { dropped: string; note: string } | null = null;
  if (response.results.length === 0 && parsed.eventsOnly) {
    for (const step of easier(parsed, today)) {
      // Only dates and topics are left to apply, so no model reads it again.
      const found = await search(step.parsed, NO_JEV);
      if (found.results.length) {
        response = found;
        parsed = step.parsed;
        relaxed = { dropped: step.dropped, note: step.note };
        break;
      }
    }
  }

  return findWhatMattersOutputSchema.parse({
    ...response,
    interpretation: [
      response.interpretation,
      parsed.topics.length ? `topics ${parsed.topics.join(", ")}` : null,
      parsed.window
        ? `${parsed.window.label} (${parsed.window.from} to ${parsed.window.to})`
        : null,
    ]
      .filter(Boolean)
      .join("; "),
    request: input.request,
    when: parsed.window,
    topics: parsed.topics,
    relaxed,
    understood,
    answer: answer && shelf ? viewAnswer(answer, shelf) : null,
    results: response.results.map((result) =>
      withAbsoluteUrls(result, siteUrl),
    ),
    boundaries: {
      sourceOwnership:
        "The credited employer or event host controls applications, registration, prices, eligibility, schedules, and decisions. Continue at the source.",
      freshness:
        'Use each result\'s checks. "unknown" means nothing published says; do not present it as known. basis "classified" or "judged" is a model decision, not a quote.',
      privacy:
        "This search is read-only. It does not create a Project, save the request, or publish a person's identity or work.",
    },
  });
}
