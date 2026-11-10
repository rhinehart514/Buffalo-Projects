import assert from "node:assert/strict";
import test from "node:test";
import {
  resolveEventRequest,
  resolvePublicReference,
} from "./searchReference.mjs";
import { SourceCache } from "./searchCache.mjs";
import { interpret } from "./searchCriteria.mjs";
import { searchEvents } from "./searchRequests.mjs";
const now = new Date("2026-11-09T18:00:00Z");
const coffee = {
  id: "d62ddcdb-0faa-4da8-88ce-5a66c6ad9dee",
  title: "Buffalo Open Coffee Club",
  organizer_name: "Buffalo Open Coffee Club",
  description: "A morning networking gathering for the startup community.",
  tags: ["Networking"],
  status: "approved",
  start_datetime: "2026-11-10T12:30:00Z",
};

test("the real misspelled similarity request resolves to public event facts locally", async () => {
  const result = await resolveEventRequest(
    "stuff that is similar to oepn coffee club?",
    now,
    undefined,
    { cache: new SourceCache(), pulse: async () => [coffee] },
  );
  assert.equal(result.help, undefined);
  assert.equal(result.criteria.reference.title, coffee.title);
  assert.equal(result.criteria.topic, "networking");
  assert.equal(result.criteria.distinct, true);
  assert.ok(!JSON.stringify(result).includes("oepn"));
  const followup = interpret("only free ones", now, result.criteria);
  assert.equal(followup.criteria.reference.id, coffee.id);
  assert.equal(followup.criteria.admission, "free");
});
test("unknown or ambiguous references ask rather than choosing silently", () => {
  assert.equal(
    resolvePublicReference("unknown community festival", [coffee]),
    null,
  );
  assert.equal(
    resolvePublicReference("open coffee club", [
      coffee,
      {
        ...coffee,
        title: "Downtown Open Coffee Club",
        id: "87b7698a-eb66-4a5d-adea-d126e2e17aee",
      },
    ]),
    null,
  );
  assert.equal(
    resolvePublicReference("oepn coffee club", [coffee]).id,
    coffee.id,
  );
});
test("reference requests preserve counts and date filters", async () => {
  const result = await resolveEventRequest(
    "give me 3 free events like open coffee club this weekend",
    now,
    undefined,
    { cache: new SourceCache(), pulse: async () => [coffee] },
  );
  assert.equal(result.criteria.limit, 3);
  assert.equal(result.criteria.admission, "free");
  assert.equal(result.criteria.from, "2026-11-14");
  assert.equal(result.criteria.to, "2026-11-15");
});
test("similarity excludes the reference itself and does not fill with rejected topic matches", async () => {
  const parsed = await resolveEventRequest(
    "stuff similar to open coffee club",
    now,
    undefined,
    { cache: new SourceCache(), pulse: async () => [coffee] },
  );
  const alternative = {
    title: "Founders coffee",
    organizer: "Another host",
    date: "2026-11-11",
    url: "https://example.org/coffee",
    registration: "https://example.org/coffee",
    search: "coffee",
    origin: "Buffalo Projects",
  };
  const result = await searchEvents(parsed.criteria, now, undefined, {
    cache: new SourceCache(),
    pulse: async () => [coffee],
    buffalo: async () => [
      alternative,
      {
        ...alternative,
        title: coffee.title,
        organizer: coffee.organizer_name + " and BootSector",
        url: "https://example.org/same-coffee",
        registration: "https://example.org/same-coffee",
      },
    ],
    judge: async (_criteria, candidates) => {
      assert.equal(
        candidates.some((event) => event.title === coffee.title),
        false,
      );
      return [];
    },
  });
  assert.deepEqual(result.matches, []);
});
