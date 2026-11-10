import { interpret } from "./searchCriteria.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { SourceCache } from "./searchCache.mjs";
import {
  understandEventRequest,
} from "./searchUnderstanding.mjs";

const now = new Date("2026-11-09T18:00:00Z");
const coffee = {
  id: "d62ddcdb-0faa-4da8-88ce-5a66c6ad9dee",
  title: "Buffalo Open Coffee Club",
  organizer_name: "Buffalo Open Coffee Club",
  description: "A morning networking gathering for the startup community.",
  tags: ["Networking"],
  status: "approved",
};
const reading = (overrides = {}) => ({
  goal: "accept",
  topic: "unstated",
  purpose: "unstated",
  admission: "unstated",
  format: "unstated",
  followUp: "reject",
  namesEvent: "reject",
  unsupported: "reject",
  distinct: "reject",
  ...overrides,
});
const options = (meaning, seen = []) => ({
  cache: new SourceCache(),
  pulse: async () => [coffee],
  interpret: async (state) => {
    seen.push(state);
    return reading(meaning);
  },
});

test("a free-form similarity request becomes validated criteria with the catalog event", async () => {
  const seen = [];
  const result = await understandEventRequest(
    "<@U1> stuff that is similar to oepn coffee club?",
    now,
    undefined,
    options({ namesEvent: "accept" }, seen),
  );
  assert.equal(result.criteria.reference.id, coffee.id);
  assert.equal(result.criteria.topic, "networking");
  assert.equal(result.criteria.distinct, true);
  assert.equal(result.criteria.from, "2026-11-09");
  assert.equal(result.criteria.to, "2026-11-15");
  assert.equal(result.request, "stuff that is similar to oepn coffee club?");
  assert.ok(!seen[0].request.includes("<@"));
});

test("code owns dates and counts even when the model reads the meaning", async () => {
  const result = await understandEventRequest(
    "give me three things founders would actually like next week, free",
    now,
    undefined,
    options({ topic: "startup", admission: "free" }),
  );
  assert.deepEqual(
    {
      topic: result.criteria.topic,
      from: result.criteria.from,
      to: result.criteria.to,
      admission: result.criteria.admission,
      limit: result.criteria.limit,
    },
    {
      topic: "startup",
      from: "2026-11-16",
      to: "2026-11-22",
      admission: "free",
      limit: 3,
    },
  );
});

test("unsupported or doubtful constraints go to the local rules, which state them", async () => {
  for (const unsupported of ["accept", "unsure"]) {
    const result = await understandEventRequest(
      "networking events near Elmwood after 6pm",
      now,
      undefined,
      options({ topic: "networking", unsupported }),
    );
    assert.equal(result.fallback, true);
  }
  assert.match(interpret("networking events near Elmwood after 6pm", now).help, /distance/);
});

test("follow-ups inherit only when the model reads one, and keep the reference", async () => {
  const first = await understandEventRequest(
    "similar to open coffee club",
    now,
    undefined,
    options({ namesEvent: "accept" }),
  );
  const refined = await understandEventRequest(
    "only the free ones",
    now,
    first.criteria,
    options({ followUp: "accept", admission: "free" }),
  );
  assert.equal(refined.criteria.reference.id, coffee.id);
  assert.equal(refined.criteria.admission, "free");
  const fresh = await understandEventRequest(
    "tech events tomorrow",
    now,
    first.criteria,
    options({ topic: "tech" }),
  );
  assert.equal(fresh.criteria.reference, undefined);
  assert.equal(fresh.criteria.from, "2026-11-10");
});

test("a named event that is not in the catalog asks instead of broadening", async () => {
  const result = await understandEventRequest(
    "more like the Rust Belt Robotics Night",
    now,
    undefined,
    options({ namesEvent: "accept" }),
  );
  assert.match(result.help, /could not identify one public event/);
});

test("non-event messages and impossible windows get help, and model failure is surfaced to the caller", async () => {
  assert.equal(
    (
      await understandEventRequest(
        "what's the weather",
        now,
        undefined,
        options({ goal: "reject" }),
      )
    ).fallback,
    true,
  );
  assert.match(
    (
      await understandEventRequest(
        "events 2026-12-01 to 2027-01-15",
        now,
        undefined,
        options(),
      )
    ).help,
    /28 days at a time/,
  );
  await assert.rejects(
    understandEventRequest("tech events", now, undefined, {
      interpret: async () => {
        throw new Error("Jev daily call cap reached");
      },
    }),
  );
});
