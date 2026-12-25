import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { publicFinds } from "./findsRuntime";

import { eventUpcomingDate } from "@/events/publicIndex";
import { readEventContext } from "@/events/readContext";
import { listOpenFunding } from "@/funding/catalog";
import { listSellingPlaces } from "@/selling/catalog";

function opened() {
  vi.stubEnv("BUFFALO_FINDS_ENABLED", "1");
  const finds = publicFinds("caller");
  if (!finds) {
    throw new Error("The gate is on, so shared pages must be open.");
  }
  return finds;
}

beforeEach(() => {
  // The day the sample events were read, so some are always still to come.
  vi.useFakeTimers({ now: new Date("2026-10-23T12:00:00Z"), toFake: ["Date"] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

it("answers nothing while the gate is off", () => {
  vi.stubEnv("BUFFALO_FINDS_ENABLED", "");
  expect(publicFinds("caller")).toBeUndefined();
});

it("matches a shared event against the ones still to come, by their own links", async () => {
  const { events, records, today } = await readEventContext();
  const { listed, published } = opened();
  const upcoming = events.filter((event) => eventUpcomingDate(event, today));

  expect(upcoming.length).toBeGreaterThan(0);
  expect(await published()).toHaveLength(records.length);
  expect(
    (await listed("event")).map(({ name, sources }) => [name, sources[0]]),
  ).toEqual(upcoming.map(({ name, sourceUrl }) => [name, sourceUrl]));
});

it("matches the funding we list, by its page here and its own links", async () => {
  const programs = listOpenFunding();
  expect(programs.length).toBeGreaterThan(0);
  expect(await opened().listed("funding")).toEqual(
    programs.map(({ id, name, sourceUrl, applyUrl }) => ({
      name,
      url: expect.stringContaining(id),
      sources: [sourceUrl, applyUrl],
    })),
  );
});

it("matches the places to sell we list, by every page of theirs we quote", async () => {
  const places = listSellingPlaces();
  const listed = await opened().listed("place-to-sell");
  expect(places.length).toBeGreaterThan(0);
  expect(listed.map(({ name }) => name)).toEqual(places.map((p) => p.name));
  for (const [index, { applyUrl }] of places.entries()) {
    expect(listed[index]?.sources).toContain(applyUrl);
  }
});
