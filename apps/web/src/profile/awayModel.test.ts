import type { Handoff } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import {
  AWAY_CAP,
  AWAY_FALLBACK_MS,
  AWAY_REACH_MS,
  awayFrom,
  awaySince,
  composeAway,
} from "./awayModel";

import type { Exchange } from "@/exchanges/contracts";

const NOW = Date.parse("2026-11-13T12:00:00Z");

function handoff(over: Partial<Handoff>): Handoff {
  return {
    id: "h1",
    repo: "me/site",
    kind: "fix",
    title: "Fix the 404",
    brief: "Make /about answer.",
    status: "queued",
    createdAt: "2026-11-13T08:00:00.000Z",
    ...over,
  };
}

function exchange(over: Partial<Exchange>): Exchange {
  return {
    id: "e1",
    kind: "share",
    subject: "Site",
    with: { kind: "person", name: "Mika" },
    moves: [
      { at: "2026-11-12T10:00:00.000Z", by: "you", did: "sent", via: "owner" },
    ],
    opens: [],
    seenAt: null,
    createdAt: "2026-11-12T10:00:00.000Z",
    updatedAt: "2026-11-12T10:00:00.000Z",
    ...over,
  };
}

describe("composeAway", () => {
  it("says nothing for a queued hand-off the owner made", () => {
    expect(composeAway([handoff({})], [])).toEqual([]);
  });

  it("reports claimed, done and failed with what the record holds", () => {
    const events = composeAway(
      [
        handoff({
          id: "a",
          status: "done",
          claimedBy: "cli:mac",
          claimedAt: "2026-11-13T09:00:00.000Z",
          result: {
            summary: "Added the route.",
            url: "https://example.com/pr/1",
            finishedAt: "2026-11-13T10:00:00.000Z",
          },
        }),
        handoff({
          id: "b",
          status: "failed",
          result: {
            summary: "Tests failed.",
            finishedAt: "2026-11-13T11:00:00.000Z",
          },
        }),
      ],
      [],
    );
    expect(events.map((event) => event.id)).toEqual([
      "b:failed",
      "a:done",
      "a:claimed",
    ]);
    expect(events[1]).toMatchObject({
      who: "mac",
      what: "finished “Fix the 404”",
      source: "me/site",
      detail: "Added the route.\nhttps://example.com/pr/1",
    });
    expect(events[0]?.who).toBe("Your assistant");
    expect(events[2]?.detail).toBe("Make /about answer.");
  });

  it("lists each open and the would-use of a shared project", () => {
    const events = composeAway(
      [],
      [
        exchange({
          opens: ["2026-11-13T07:00:00.000Z"],
          wouldUseAt: "2026-11-13T07:30:00.000Z",
          note: "Look at this",
        }),
      ],
    );
    expect(events.map((event) => event.what)).toEqual([
      "said they would use Site",
      "opened Site",
    ]);
    expect(events[1]?.detail).toBe("Your line with it: Look at this");
  });

  it("reports a question asked and the other side's own moves, not the owner's", () => {
    const events = composeAway(
      [],
      [
        exchange({
          id: "q",
          kind: "answer",
          subject: "Are you free in March?",
          moves: [
            {
              at: "2026-11-13T06:00:00.000Z",
              by: "them",
              did: "received",
              via: "link",
            },
          ],
        }),
        exchange({
          id: "a",
          kind: "question",
          subject: "Intro?",
          moves: [
            {
              at: "2026-11-12T01:00:00.000Z",
              by: "you",
              did: "sent",
              via: "owner",
            },
            {
              at: "2026-11-13T05:00:00.000Z",
              by: "them",
              did: "answered",
              via: "link",
              note: "Yes.",
            },
            {
              at: "2026-11-13T05:30:00.000Z",
              by: "them",
              did: "declined",
              via: "owner",
            },
          ],
        }),
      ],
    );
    expect(events.map((event) => [event.what, event.detail])).toEqual([
      ["asked you a question", "Are you free in March?"],
      ["answered “Intro?”", "Yes."],
    ]);
  });
});

describe("awayFrom", () => {
  it("falls back to a day when nothing was kept or it is unusable", () => {
    for (const stored of [null, "", "nope", String(NOW + 1000)]) {
      expect(awayFrom(stored, NOW)).toBe(NOW - AWAY_FALLBACK_MS);
    }
  });

  it("uses the last look, but never reaches past the limit", () => {
    expect(awayFrom(String(NOW - 5000), NOW)).toBe(NOW - 5000);
    expect(awayFrom("1", NOW)).toBe(NOW - AWAY_REACH_MS);
  });
});

describe("awaySince", () => {
  it("keeps what came after the instant, newest first, in a short list", () => {
    const events = composeAway(
      [],
      [
        exchange({
          opens: Array.from({ length: 30 }, (_, at) =>
            new Date(NOW - (at + 1) * 60_000).toISOString(),
          ),
        }),
      ],
    );
    const shown = awaySince(events, NOW - 10.5 * 60_000);
    expect(shown).toHaveLength(10);
    expect(awaySince(events, NOW - 3600_000)).toHaveLength(AWAY_CAP);
    expect(awaySince(events, NOW)).toEqual([]);
  });
});
