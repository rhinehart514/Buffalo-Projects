import { describe, expect, it } from "vitest";

import { askRecordSchema } from "../contracts";

import {
  askState,
  dayWords,
  draftOf,
  expiryChoices,
  missingFrom,
} from "./askWords";

const now = new Date("2026-11-24T15:00:00Z");
const ask = askRecordSchema.parse({
  id: "ask",
  ownerId: "owner",
  revision: 1,
  createdAt: now.toISOString(),
  updatedAt: now.toISOString(),
  project: { ownerId: "owner", projectId: "project" },
  kind: "need",
  title: "A second pair of hands",
  text: "Two people on Saturdays.",
  reach: null,
  expiresOn: "2026-12-04",
  publication: "draft",
  lifecycle: "open",
  resolution: null,
  sourceFingerprint: "x",
  approvedAt: null,
});

describe("what an owner reads about their ask", () => {
  it("says a day without letting the clock move it", () => {
    expect(dayWords("2026-12-04")).toBe("Dec 4");
  });

  it("says each state in one word with its tone", () => {
    expect(askState(ask, now)).toEqual({
      word: "Draft, only you see it",
      tone: "quiet",
    });
    expect(askState({ ...ask, publication: "published" }, now)).toEqual({
      word: "Open until Dec 4",
      tone: "open",
    });
    expect(
      askState(
        { ...ask, publication: "published", expiresOn: "2026-11-20" },
        now,
      ).word,
    ).toBe("Expired Nov 20");
    expect(
      askState({ ...ask, publication: "published", lifecycle: "resolved" }, now)
        .word,
    ).toBe("Resolved");
    expect(askState({ ...ask, expiresOn: "2026-11-20" }, now).tone).toBe("bad");
  });

  it("offers days that all fall inside the 90 allowed", () => {
    const days = expiryChoices(now).map((choice) => choice.day);
    expect(days).toEqual([
      "2026-12-01",
      "2026-12-08",
      "2026-12-24",
      "2027-02-22",
    ]);
  });

  it("asks for the words before they can be saved", () => {
    expect(missingFrom({ ...draftOf(ask), title: " " })).toBe(
      "Say what you need, in a line.",
    );
    expect(missingFrom({ ...draftOf(ask), kind: "offer", title: "" })).toBe(
      "Say what you offer, in a line.",
    );
    expect(missingFrom({ ...draftOf(ask), text: "" })).toMatch(
      /a little more/u,
    );
    expect(missingFrom(draftOf(ask))).toBeNull();
  });
});
