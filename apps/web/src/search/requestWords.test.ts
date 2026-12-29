import { describe, expect, it } from "vitest";

import { parseRequest } from "./requestReading";
import {
  EVENT_WORDS,
  FOLLOW_UP,
  FOLLOW_UP_WORDS,
  leavesOutEvents,
} from "@/intent/requestWords";

describe("what a request asks for", () => {
  it.each([
    ["apprenticeships this week", false],
    ["apprenticeships happening this week", false],
    ["fair apprenticeships this week", false],
    ["shifts this weekend", false],
    ["jobs happening this week", false],
    ["apprenticeship workshops this week", true],
    ["electrician apprenticeship workshops", true],
    ["apprentice open house this week", true],
    ["night shift events this week", true],
    ["apprenticeship info session this week", true],
    ["apprenticeship class this week", true],
    ["apprentices networking tonight", true],
    ["class A driver apprenticeship this week", false],
  ])("reads %j as only events: %s", (request, eventsOnly) => {
    expect(parseRequest(request, undefined, "2026-12-14").eventsOnly).toBe(
      eventsOnly,
    );
  });

  it.each([
    ["what jobs are happening this week", true],
    ["fair chance jobs this week", true],
    ["lecture jobs this week", true],
    ["fair apprenticeships this week", true],
    ["weekend work", true],
    ["networking jobs this week", true],
    ["job fairs this week", false],
    ["career fair jobs this week", false],
    ["night shift events this week", false],
    ["drinks after work", false],
  ])("dates %j by nothing: %s", (request, onlyOpenings) => {
    expect(leavesOutEvents(request, false)).toBe(onlyOpenings);
  });

  it("lets a role name an event's crowd, but not a fair wage", () => {
    expect(leavesOutEvents("developer hackathon this weekend", true)).toBe(
      false,
    );
    expect(leavesOutEvents("fair pay nurse this week", true)).toBe(true);
    expect(leavesOutEvents("mixer driver today", true)).toBe(true);
  });

  it("reads every kind of event as a request for events", () => {
    for (const request of ["job fair", "hackathon", "open mic", "meet-ups"]) {
      expect(EVENT_WORDS.test(request), request).toBe(true);
    }
  });

  it("keeps the words of a follow-up that say where", () => {
    expect(FOLLOW_UP.test("anything closer")).toBe(true);
    expect("what about nearby ones".replace(FOLLOW_UP_WORDS, "").trim()).toBe(
      "nearby",
    );
  });
});
