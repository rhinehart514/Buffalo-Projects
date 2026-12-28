import { beforeAll, describe, expect, it, vi } from "vitest";

import { ASKED_ON, REQUESTS, type Request } from "./__fixtures__/requests";
import { FRESH, LAST, LATER } from "./__fixtures__/fresh";
import { HELD_BACK, OPEN, score, type Heard } from "./__fixtures__/score";
import { answerRequest, type Answer, type Hit } from "./answer";
import type { Reading } from "./contracts";
import { townsOf } from "./match";
import { readRequest } from "./read";
import { readBuffaloRows } from "./readRows";
import type { BuffaloRows } from "./rows";

import * as eventReads from "@/events/readContext";
import * as jobReads from "@/jobs/jobsSnapshot";
import { publicSearchItems } from "@/search/data";
import { findWhatMatters } from "@/search/publicMcp";
import { JOBS_SNAPSHOT_READ_AT as NOW } from "@/test/jobsSnapshotClock";
import {
  BUNDLED_JOBS,
  bundledEventContext,
  bundledProjection,
} from "@/test/publishedReads";
import { prepare } from "@/whole/model/data";
import { acts, noneSuch } from "@/whole/model/want";
import { start } from "@/whole/model/engine";
import { shape } from "@/whole/model/projectKinds";
import type { Data } from "@/whole/contract";
import RULES from "@/intent/rules.json";

let shelf: BuffaloRows;
let page: Data;
let items: ReturnType<typeof publicSearchItems>;
beforeAll(async () => {
  vi.spyOn(jobReads, "readJobsSnapshot").mockResolvedValue(BUNDLED_JOBS);
  vi.spyOn(eventReads, "readEventContext").mockResolvedValue(
    bundledEventContext(ASKED_ON),
  );
  shelf = await readBuffaloRows(NOW);
  page = prepare(shelf, RULES as never);
  items = publicSearchItems(bundledProjection(ASKED_ON, NOW.toISOString()));
});

const read = (said: string): Reading =>
  readRequest(said, { today: ASKED_ON, towns: townsOf(shelf) });
const title = (hit: Hit): string => {
  switch (hit.kind) {
    case "job":
      return shelf.jobs[hit.i]![0];
    case "event":
      return shelf.events[hit.i]![0];
    case "program":
      return shelf.funding[hit.i]!.name;
    case "place":
      return shelf.places[hit.i]!.name;
    case "step":
      return hit.step.title;
    case "opening":
      return hit.opening.title;
    case "page":
      return hit.title;
  }
};
const heard = (
  { want, also, filters }: Reading,
  { exact, found }: Pick<Answer, "exact" | "found">,
): Heard => ({
  wants: [want, ...also],
  has: filters,
  shown: found.map(title),
  nothing: !exact,
});

/** The rules on their own. */
const rules = ({ said }: Request): Heard => {
  const reading = read(said);
  return heard(reading, answerRequest(reading, shelf, ASKED_ON));
};
/** What the new app's box does first with the same words. */
const box = ({ said }: Request): Heard => {
  const reading = read(said);
  const first = acts(said, { things: [] }, page, ASKED_ON)[0];
  const answer = answerRequest(reading, shelf, ASKED_ON);
  const thing = shape(start(page, said, ASKED_ON, 1));
  const wants =
    first?.do === "mine"
      ? [
          thing.track === "work"
            ? ("job" as const)
            : thing.track === "hire"
              ? ("hire" as const)
              : reading.want === "job"
                ? ("make" as const)
                : reading.want,
          ...reading.also,
        ]
      : [reading.want, ...reading.also];
  const none =
    !first ||
    (first.do === "ask"
      ? true
      : first.do === "see"
        ? !first.n
        : first.do === "mine" && !!noneSuch(page, thing, ASKED_ON));
  return {
    ...heard(reading, answer),
    wants,
    nothing: none || reading.want === "unclear" || reading.want === "hire",
  };
};
/** What an agent gets from find_what_matters. */
const agent = async ({ said }: Request): Promise<Heard> => {
  const got = await findWhatMatters(
    { request: said },
    {
      getItems: () => items,
      getShelf: () => shelf,
      jev: { run: null, spendBudget: async () => true },
      today: () => ASKED_ON,
      now: NOW,
    },
  );
  const { understood, answer, relaxed, results } = got;
  const listed =
    understood?.want === "job" ||
    (understood?.want === "event" && answer?.exact && !relaxed);
  return {
    wants: [understood!.want, ...understood!.also],
    has: understood!.filters,
    shown: [
      ...answer!.found.map((x) => x.title),
      ...results.flatMap((result) =>
        result.kind === "organization"
          ? result.postings.map((posting) => posting.title)
          : relaxed
            ? []
            : [result.title],
      ),
    ],
    // A job or an event it says is here has to be in the results as well.
    nothing: !answer!.exact || (listed && !results.length),
  };
};

describe("what somebody typed, read the same way everywhere", () => {
  it("covers every kind, more than 120 ways", () => {
    expect(REQUESTS.length).toBeGreaterThanOrEqual(120);
    expect(new Set(REQUESTS.map(({ said }) => said)).size).toBe(
      REQUESTS.length,
    );
  });
  it.each([
    ["the rules", rules],
    ["the new app's box", box],
    ["find_what_matters", agent],
  ])("%s", async (_, hear) => {
    expect((await score(hear, OPEN)).failed).toEqual([]);
    expect((await score(hear, FRESH)).failed).toEqual([]);
    expect((await score(hear, LAST)).failed).toEqual([]);
    // Looked up as words instead: the rules don't know what these are.
    expect((await score(hear, LATER)).failed).toEqual([
      "medical billing: want unclear, not job",
      "phlebotomist: want unclear, not job",
      "good sushi: want unclear, not elsewhere",
    ]);
    // Never read while fixing, so only the count is held. Raise it, never lower it.
    expect((await score(hear, HELD_BACK)).passed).toBeGreaterThanOrEqual(59);
  });
});

/** The answer in the words somebody reads. */
const says = (said: string) => answerRequest(read(said), shelf, ASKED_ON);
describe("an answer that is honest about what is here", () => {
  it.each([
    "second shift machinist",
    "machinist, evenings",
    "2nd shift cnc job",
    "evening machinist work",
    "any machinist openings on second shift?",
  ])("%s has none, and says so before what is close", (said) => {
    const { say, exact, found, close } = says(said);
    expect(say).toMatch(/^No evening machinist jobs/u);
    expect({ exact, found }).toEqual({ exact: false, found: [] });
    expect(close.every(({ kind }) => kind === "job")).toBe(true);
  });

  it.each([
    "Looking for a welding job, no nights",
    "welder but not nights",
    "welding, cant work nights",
    "welding work without night shift",
    "welder jobs no 3rd shift",
  ])("%s leaves out every posting that says nights", (said) => {
    const { found, close } = says(said);
    for (const hit of [...found, ...close]) {
      expect(title(hit)).not.toMatch(/3rd shift|night|overnight/iu);
      expect(hit.kind === "job" && shelf.jobs[hit.i]![9]).not.toContain(
        "night",
      );
    }
  });

  it.each([
    "how do I get a food truck permit",
    "food truck license",
    "permit for a taco truck",
    "do i need a permit for my food truck",
    "what paperwork for a food truck",
  ])("%s gets the offices' own steps", (said) => {
    const { exact, found } = says(said);
    expect(exact).toBe(true);
    expect(found.every(({ kind }) => kind === "step")).toBe(true);
  });

  it("offers events to somebody who wants to meet a person, and no person", () => {
    const { say, exact, found, close } = says("I want to meet a cofounder");
    expect(say).toContain("We don’t introduce people to each other");
    expect({ exact, found }).toEqual({ exact: false, found: [] });
    expect(close.every(({ kind }) => kind === "event")).toBe(true);
  });

  it("looks up words it can't place and doesn't call them a match", () => {
    expect(says("asdf")).toMatchObject({ exact: false, close: [], lists: [] });
    expect(says("asdf").say).toContain("Nothing here says “asdf”");
  });
});
