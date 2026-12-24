import { describe, expect, it } from "vitest";

import { parseRequest } from "./requestReading";
import {
  EVENT_WORDS,
  FOLLOW_UP,
  FOLLOW_UP_WORDS,
  JOB_OR_WORK,
  JOB_WORDS,
} from "./requestWords";

describe("what a request asks for", () => {
  it("reads apprenticeships and shifts as openings, not events", () => {
    for (const request of [
      "apprenticeships this week",
      "shifts this weekend",
    ]) {
      expect(
        parseRequest(request, undefined, "2026-12-14").eventsOnly,
        request,
      ).toBe(false);
    }
  });

  it("reads every kind of event as a request for events", () => {
    for (const request of ["job fair", "hackathon", "open mic", "meet-ups"]) {
      expect(EVENT_WORDS.test(request), request).toBe(true);
    }
  });

  it('takes "work" for openings on the map, but not "after work"', () => {
    expect(JOB_WORDS.test("weekend work")).toBe(false);
    expect(JOB_OR_WORK.test("weekend work")).toBe(true);
    expect(JOB_OR_WORK.test("drinks after work")).toBe(false);
  });

  it("keeps the words of a follow-up that say where", () => {
    expect(FOLLOW_UP.test("anything closer")).toBe(true);
    expect("what about nearby ones".replace(FOLLOW_UP_WORDS, "").trim()).toBe(
      "nearby",
    );
  });
});
