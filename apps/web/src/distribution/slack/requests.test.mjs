import assert from "node:assert/strict";
import test from "node:test";
import { interpret } from "../../events/searchCriteria.mjs";
import { mergeEvents } from "../../events/searchIdentity.mjs";
import { readBuffalo } from "../../events/searchSources.mjs";
const parseRequest = (text, now) => {
  const c = interpret(text, now).criteria;
  return c
    ? {
        topic: c.topic,
        from: c.from,
        to: c.to,
        ...(c.admission ? { admission: c.admission } : {}),
      }
    : null;
};
import { permitted, receive } from "./bot.mjs";
import { CHANNEL, TEAM } from "./approval.mjs";

test("fixed request criteria handle New York dates, week boundaries and supported topics", () => {
  const now = new Date("2026-11-09T01:00:00Z"); // Sunday evening in New York
  assert.deepEqual(parseRequest("hey I want tech events this week", now), {
    topic: "tech",
    from: "2026-11-08",
    to: "2026-11-08",
  });
  assert.deepEqual(parseRequest("startup events next week", now), {
    topic: "startup",
    from: "2026-11-09",
    to: "2026-11-15",
  });
  assert.deepEqual(parseRequest("events tomorrow", now), {
    topic: "all",
    from: "2026-11-09",
    to: "2026-11-09",
  });
  assert.equal(parseRequest("free tech events", now).admission, "free");
  assert.equal(parseRequest("music events this week", now), null);
  assert.equal(parseRequest("not tech events", now), null);
  assert.equal(parseRequest("tell someone to contact me", now), null);
});
test("Pulse wins shared organizer links and normalized titles; distinct dates survive", () => {
  const pulse = {
    title: "Code & Coffee",
    date: "2026-11-10",
    registration: "https://meetup.com/x/events/123/?utm_source=a",
    origin: "WNY Pulse",
    search: "code coffee",
  };
  const bp = {
    ...pulse,
    title: "Code and Coffee meetup",
    registration: "https://www.meetup.com/x/events/123/",
    origin: "Buffalo Projects",
  };
  const rows = mergeEvents(
    [pulse],
    [
      bp,
      { ...bp, date: "2026-11-11" },
      {
        ...bp,
        title: "Different tech event",
        registration: "https://example.org/other",
      },
    ],
    "tech",
  );
  assert.equal(rows.length, 3);
  assert.equal(rows[0].origin, "WNY Pulse");
  assert.equal(
    mergeEvents(
      [pulse],
      [
        {
          ...bp,
          title: "Code & Coffee!",
          registration: "https://different.org/event",
        },
      ],
      "tech",
    ).length,
    1,
  );
});
const payload = {
  team_id: TEAM,
  api_app_id: "A0CG51BBASE",
  event_id: "Ev1",
  event: {
    type: "app_mention",
    channel: CHANNEL,
    user: "U08C009FWK1",
    ts: "123.456",
    text: "tech events",
  },
};
test("mentions reject other channels, people, apps, workspaces, bots and message events", () => {
  assert.equal(permitted(payload), true);
  for (const event of [
    { channel: "public" },
    { user: "outsider" },
    { bot_id: "B1" },
    { type: "message" },
  ])
    assert.equal(
      permitted({ ...payload, event: { ...payload.event, ...event } }),
      false,
    );
  assert.equal(permitted({ ...payload, team_id: "other" }), false);
  assert.equal(permitted({ ...payload, api_app_id: "other" }), false);
});
test("the production receiver admits only permitted mentions", async () => {
  let count = 0;
  const runtime = {
    accept: async (input) => {
      count++;
      assert.equal(input.event.ts, "123.456");
      return true;
    },
  };
  assert.equal(await receive(payload, runtime), true);
  assert.equal(await receive({ ...payload, team_id: "other" }, runtime), false);
  assert.equal(count, 1);
});
test("Buffalo read sends only dates and pagination, preserves all matching occurrences", async () => {
  const criteria = { topic: "tech", from: "2026-11-09", to: "2026-11-15" };
  const fetcher = async (_url, options) => {
    const request = JSON.parse(options.body);
    assert.deepEqual(request.params.arguments, {
      from: criteria.from,
      to: criteria.to,
      offset: 0,
      limit: 50,
    });
    return new globalThis.Response(
      JSON.stringify({
        result: {
          structuredContent: {
            events: [
              {
                name: "Tech meetup",
                feedId: "fixture-public-feed",
                source: { id: "individual-record-source" },
                type: "software",
                host: "Organizer",
                venue: "Venue",
                sourceUrl: "https://example.org/event",
                dateOrCadence: "Tuesdays",
                occurrenceDates: ["2026-11-10", "2026-11-12", "2026-11-20"],
              },
            ],
            pagination: { nextOffset: null },
          },
        },
      }),
    );
  };
  const result = await readBuffalo(criteria, fetcher);
  assert.equal(result.length, 2);
  assert.equal(result[0].sourceId, "fixture-public-feed");
  assert.deepEqual(
    result.map((item) => item.date),
    ["2026-11-10", "2026-11-12"],
  );
});
test("tech matching does not treat Tai Chi as AI", () => {
  const rows = mergeEvents(
    [],
    [
      {
        title: "T'ai Chi",
        date: "2026-11-10",
        origin: "Buffalo Projects",
        search: "T'ai Chi",
      },
    ],
    "tech",
  );
  assert.equal(rows.length, 0);
});
