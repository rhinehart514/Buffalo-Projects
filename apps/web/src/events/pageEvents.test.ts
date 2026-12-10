import { describe, expect, it } from "vitest";

import { fileExtractionCache, isQuoted } from "@/services/groundedExtraction";
import { emptyJevStats } from "@/services/jev";
import { agreeableJev } from "@/test/fakeJev";

import {
  fixtureMarkdown,
  PAGE_FIXTURE_NOW,
  PAGE_FIXTURES,
  PAGE_RECORDINGS_DIR,
  scorePageFixture,
} from "../../tests/fixtures/events/pages/fixtures";
import { pageBlocks } from "./pageBlocks";
import { blockCandidates, meridiemCounts } from "./pageCandidates";
import { monthlyOccurrences, readPageEvents } from "./pageEvents";
import { pickSpan } from "./spanChoice";

const recordings = fileExtractionCache(PAGE_RECORDINGS_DIR);
const erie = PAGE_FIXTURES.find((fixture) => fixture.id === "erie-county")!;

function replay(fixture: (typeof PAGE_FIXTURES)[number]) {
  return readPageEvents({
    markdown: fixtureMarkdown(fixture),
    feed: fixture.feed,
    now: PAGE_FIXTURE_NOW,
    run: null,
    cache: recordings,
  });
}

describe("page event reading on real pages (recorded Jev answers)", () => {
  it.each(PAGE_FIXTURES.map((fixture) => [fixture.id, fixture] as const))(
    "%s: every labeled event with its time and venue, and nothing else",
    async (_id, fixture) => {
      const read = await replay(fixture);
      const score = scorePageFixture(fixture, read.result.records);

      expect(read.pending).toBe(0);
      expect(score.missing).toEqual([]);
      expect(score.wrong).toEqual([]);
      expect(score.extra).toEqual([]);
    },
  );

  it("quotes the page for every published field", async () => {
    for (const fixture of PAGE_FIXTURES) {
      const markdown = fixtureMarkdown(fixture);
      const { result } = await replay(fixture);
      for (const record of result.records) {
        const evidence = result.evidence?.[record.id] ?? {};
        expect(evidence.name).toBeDefined();
        expect(evidence.date).toBeDefined();
        for (const quote of Object.values(evidence)) {
          expect(isQuoted(quote, markdown)).toBe(true);
        }
      }
    }
  });

  it("reads Erie County's monthly clinics as rules and skips its multi-week courses", async () => {
    const { result } = await replay(erie);
    const wedi = result.records.find(
      (record) => record.id === "business-law-advice-at-wedi-2026-10-06",
    )!;

    expect(wedi).toMatchObject({
      dateOrCadence: "2026-10-06 12:00 PM to 2:00 PM",
      venue: "West Side Bazaar, 1432 Niagara Street, Buffalo, NY 14213",
      isRecurring: true,
      sourceUrl: erie.feed.url,
    });
    expect(result.evidence?.[wedi.id]).toEqual({
      name: "Business Law Advice at WEDI",
      date: "first Tuesday of the month",
      startTime: "12pm-2pm",
      endTime: "12pm-2pm",
      venue: "West Side Bazaar  \n1432 Niagara Street  \nBuffalo, NY 14213",
    });
    expect(result.rejected).toEqual([
      "Cooperative Changemakers Fellowship: not a single event or monthly session (course, 0% event)",
      "SCOPE: not a single event or monthly session (course, 0% event)",
    ]);
  });

  it("asks nothing about blocks without a date or monthly rule, and leaves the rest pending without Jev", async () => {
    const stats = emptyJevStats();
    const read = await readPageEvents({
      markdown: fixtureMarkdown(erie),
      feed: erie.feed,
      now: PAGE_FIXTURE_NOW,
      run: null,
      stats,
    });

    // 6 of the page's 12 blocks have a date or rule; the articles do not.
    expect(read).toMatchObject({ blocks: 6, pending: 6 });
    expect(read.result.records).toEqual([]);
    expect(stats.calls).toBe(0);
  });

  it("publishes only spans code proposed, whatever Jev answers", async () => {
    // Jev says every block is an event and picks the first option everywhere.
    const jev = agreeableJev();
    const markdown = fixtureMarkdown(erie);
    const { result } = await readPageEvents({
      markdown,
      feed: erie.feed,
      now: PAGE_FIXTURE_NOW,
      run: jev.run,
    });

    expect(result.records.length).toBeGreaterThan(0);
    for (const quote of Object.values(result.evidence ?? {}).flatMap(
      Object.values,
    )) {
      expect(isQuoted(quote, markdown)).toBe(true);
    }
  });
});

describe("span picking", () => {
  const answer = (probabilities: Record<string, number>) => ({
    type: "choice",
    probabilities,
  });

  it("takes the top span only when it clears the floor", () => {
    expect(pickSpan(answer({ option_0: 0.1, option_1: 0.9, none: 0 }))).toBe(1);
    expect(
      pickSpan(answer({ option_0: 0.55, option_1: 0.05, none: 0.4 })),
    ).toBeNull();
    expect(pickSpan(answer({ option_0: 0.1, none: 0.9 }))).toBeNull();
    expect(() => pickSpan({ type: "noul", noul: 1 })).toThrow();
  });
});

describe("page blocks and candidates", () => {
  const reference = PAGE_FIXTURE_NOW;

  it("moves a card's date above the title into the title's block", () => {
    const blocks = pageBlocks(
      "Intro text.\n\nOctober 21, 2026\n\n### Making Your Financials Work\n\nA workshop.",
      reference,
    );
    expect(blocks.map((block) => block.heading)).toEqual([
      null,
      "Making Your Financials Work",
    ]);
    expect(blocks[1]!.text).toContain("October 21, 2026");
  });

  it("treats a date styled as a heading as content, not a new block", () => {
    const blocks = pageBlocks(
      "# Fall Hike\n\n#### Saturday, October 3\n\n#### 10:00 a.m. - 12:30 p.m.\nKenneglenn Preserve, East Aurora, NY",
      reference,
    );
    expect(blocks).toHaveLength(1);
    const candidates = blockCandidates(blocks[0]!, {
      reference,
      pageUrl: "https://example.org/events",
      allowedHosts: ["example.org"],
    });
    // Jev chooses the title; code only rules out the date and time lines.
    expect(candidates.titles.map((title) => title.value)).toEqual([
      "Fall Hike",
      "Kenneglenn Preserve, East Aurora, NY",
    ]);
    expect(candidates.dates.map((date) => date.value)).toEqual(["2026-10-03"]);
    expect(candidates.times.map((time) => time.value)).toEqual([
      { start: "10:00", end: "12:30" },
    ]);
    expect(candidates.venues.map((venue) => venue.value)).toEqual([
      "Kenneglenn Preserve, East Aurora, NY",
    ]);
  });

  it("splits a list whose items each carry a date into one block per item", () => {
    const blocks = pageBlocks(
      "## Upcoming\n\n* Oct 8: Founder Coffee at 469 Franklin\n* Oct 15: Demo Night\n* Nov 2: Pitch Practice",
      reference,
    );
    expect(blocks.map((block) => block.text)).toEqual([
      "## Upcoming",
      "* Oct 8: Founder Coffee at 469 Franklin",
      "* Oct 15: Demo Night",
      "* Nov 2: Pitch Practice",
    ]);
    const [, first] = blocks;
    const candidates = blockCandidates(first!, {
      reference,
      pageUrl: "https://example.org/events",
      allowedHosts: ["example.org"],
    });
    // A registered place is a venue candidate wherever the page names it.
    expect(candidates.venues.map((venue) => venue.span)).toEqual([
      "469 Franklin",
    ]);
  });

  it("reads bare time pairs, monthly rules, and ignores dates inside links", () => {
    const [block] = pageBlocks(
      "### Clinic\n\nEvery third Wednesday of every month, 10:00 AM 12:00 PM. [Archive](https://example.org/2024/05/01/old)",
      reference,
    );
    const candidates = blockCandidates(block!, {
      reference,
      pageUrl: "https://example.org/events",
      allowedHosts: ["example.org"],
    });
    expect(candidates.rules).toEqual([
      {
        span: "third Wednesday of every month",
        value: { ordinal: 3, weekday: "wednesday" },
      },
    ]);
    expect(candidates.times).toEqual([
      { span: "10:00 AM 12:00 PM", value: { start: "10:00", end: "12:00" } },
    ]);
    expect(candidates.dates).toEqual([]);
  });

  it("settles a show's AM or PM by what its own listing says most", () => {
    const [block] = pageBlocks(
      [
        "### Comedy Night",
        "",
        "Friday, October 16, 2026 at 7:30 AM",
        "",
        ...Array.from(
          { length: 9 },
          (_, index) => `Show ${index + 1}: 7:30 PM`,
        ),
      ].join("\n"),
      reference,
    );
    const candidates = blockCandidates(block!, {
      reference,
      pageUrl: "https://example.org/events",
      allowedHosts: ["example.org"],
    });
    expect(candidates.times.map((time) => time.value)).toContainEqual({
      start: "19:30",
      end: null,
    });
    expect(candidates.times.map((time) => time.value)).not.toContainEqual({
      start: "07:30",
      end: null,
    });
  });

  it("keeps a stated AM when other events on the page are at the same PM time", () => {
    // Each block is one event; their AM and PM never vote on each other.
    const starts = [
      "### Breakfast Club\n\nFriday, October 16, 2026 at 7:30 AM",
      "### Comedy Night\n\nFriday, October 16, 2026 at 7:30 PM",
      "### Late Show\n\nSaturday, October 17, 2026 at 7:30 PM",
    ].map((markdown) => {
      const [block] = pageBlocks(markdown, reference);
      return blockCandidates(block!, {
        reference,
        pageUrl: "https://example.org/events",
        allowedHosts: ["example.org"],
      }).times.map((time) => time.value.start);
    });
    expect(starts).toEqual([["07:30"], ["19:30"], ["19:30"]]);
  });

  it("drops a time whose AM or PM the page leaves a tie", () => {
    const [block] = pageBlocks(
      "### Open Studio\n\nOctober 16, 2026 at 7:30 AM\n\nAlso 7:30 PM",
      reference,
    );
    const candidates = blockCandidates(block!, {
      reference,
      pageUrl: "https://example.org/events",
      allowedHosts: ["example.org"],
    });
    expect(candidates.times).toEqual([]);
  });

  it("counts each clock time's AM and PM, spelled out or not", () => {
    expect(
      meridiemCounts("Doors 6:30 p.m., show 7:30 PM, brunch 10 AM"),
    ).toEqual({
      byClock: new Map([
        ["6:30", { am: 0, pm: 1 }],
        ["7:30", { am: 0, pm: 1 }],
        ["10:00", { am: 1, pm: 0 }],
      ]),
      total: { am: 1, pm: 2 },
    });
  });

  it("computes the Nth and last weekday of each month", () => {
    expect(
      monthlyOccurrences(
        { ordinal: 3, weekday: "wednesday" },
        "2026-09-25",
        70,
      ),
    ).toEqual(["2026-10-21", "2026-11-18"]);
    expect(
      monthlyOccurrences({ ordinal: -1, weekday: "friday" }, "2026-09-01", 40),
    ).toEqual(["2026-09-25"]);
  });
});
