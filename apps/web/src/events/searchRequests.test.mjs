import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const now = new Date("2026-11-09T18:00:00Z");
const temp = async (fn) => {
  const dir = await mkdtemp(join(tmpdir(), "pulse-test-"));
  try {
    await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};
import { interpret, matchesFilters } from "./searchCriteria.mjs";
import { SourceCache } from "./searchCache.mjs";
import { searchEvents } from "./searchRequests.mjs";
import { mergeEvents } from "./searchIdentity.mjs";
test("supported phrases produce explicit dates, price and format without dropping unknown constraints", () => {
  assert.deepEqual(
    interpret("hey can you find free tech events this Saturday?", now).criteria,
    {
      topic: "tech",
      from: "2026-11-14",
      to: "2026-11-14",
      admission: "free",
      format: null,
    },
  );
  assert.equal(
    interpret("in-person events November 12", now).criteria.format,
    "in-person",
  );
  assert.equal(
    interpret("events 2026-11-12 to 2026-11-15", now).criteria.to,
    "2026-11-15",
  );
  for (const text of [
    "tech events near me",
    "tech events before 5pm",
    "events February 30",
    "tech events next month",
    "tech events 2026-12-01 to 2027-01-01",
    "paid free events",
    "events 2026-99-99",
  ])
    assert.ok(interpret(text, now).help, text);
  // A word that is not a filter is searched without, and handed back as not used.
  const pizza = interpret("tech events with pizza", now);
  assert.equal(pizza.criteria.topic, "tech");
  assert.deepEqual(pizza.ignored, ["pizza"]);
  assert.ok(interpret("pizza and vibes", now).help);
});
test("follow-ups retain only structured criteria and unknown admission/format never matches filters", () => {
  const previous = interpret("tech events this week", now).criteria;
  const next = interpret("only free ones", now, previous).criteria;
  assert.equal(next.topic, "tech");
  assert.equal(next.to, previous.to);
  assert.equal(next.admission, "free");
  assert.equal(
    interpret("what about next week?", now, next).criteria.from,
    "2026-11-16",
  );
  assert.equal(matchesFilters({}, next), false);
  assert.equal(matchesFilters({ admission: "free" }, next), true);
  assert.equal(
    matchesFilters(
      { admission: "free", format: null },
      { ...next, format: "online" },
    ),
    false,
  );
});
test("cache coalesces reads, survives restart, labels stale fallback and refuses expired data", async () =>
  temp(async (dir) => {
    let clock = 100000,
      calls = 0;
    const cache = new SourceCache(dir, {
      ttl: 100,
      maxAge: 1000,
      now: () => clock,
    });
    const load = async () => {
      calls++;
      return [{ title: "Public event" }];
    };
    await Promise.all([cache.get("source", load), cache.get("source", load)]);
    assert.equal(calls, 1);
    const reboot = new SourceCache(dir, {
      ttl: 100,
      maxAge: 1000,
      now: () => clock,
    });
    assert.equal(
      (
        await reboot.get("source", () => {
          throw Error("offline");
        })
      ).stale,
      false,
    );
    clock += 200;
    const stale = await reboot.get("source", () => {
      throw Error("offline");
    });
    assert.equal(stale.stale, true);
    assert.equal(stale.at, 100000);
    clock += 2000;
    await assert.rejects(
      reboot.get("source", () => {
        throw Error("offline");
      }),
      /offline/,
    );
  }));

test("source failures are disclosed and never presented as complete empty coverage", async () => {
  const draft = await searchEvents("tech events tomorrow", now, undefined, {
    cache: new SourceCache(),
    nights: async () => [],
    pulse: async () => {
      throw Error("down");
    },
    buffalo: async () => [],
  });
  assert.match(draft.notes.join(" "), /WNY Pulse is unavailable/);
  assert.equal(draft.matches.length, 0);
});
test("duplicate identity retains query event IDs and distinct organizers while normalizing trackers", () => {
  const row = {
    title: "Tech conference",
    organizer: "Host A",
    date: "2026-11-12",
    search: "tech",
    origin: "WNY Pulse",
    registration: "https://example.org/events?id=1&utm_source=pulse",
  };
  assert.equal(
    mergeEvents(
      [row],
      [
        {
          ...row,
          origin: "Buffalo Projects",
          registration: "https://example.org/events?id=1",
        },
      ],
      "tech",
    ).length,
    1,
  );
  assert.equal(
    mergeEvents(
      [row],
      [
        {
          ...row,
          organizer: "Host B",
          origin: "Buffalo Projects",
          registration: "https://example.org/events?id=2",
        },
      ],
      "tech",
    ).length,
    2,
  );
});

test("counts are exact constraints and fresh searches do not inherit old filters", () => {
  assert.equal(interpret("give me 3 events", now).criteria.limit, 3);
  assert.equal(
    interpret("give me three free tech events this Saturday", now).criteria
      .limit,
    3,
  );
  assert.equal(
    interpret("give me 3 tech events where I could meet founders at", now)
      .criteria.purpose,
    "meet-founders",
  );
  assert.ok(interpret("give me 100 events", now).help);
  const previous = interpret("three free tech events tomorrow", now).criteria;
  assert.equal(interpret("only two ones", now, previous).criteria.limit, 2);
  assert.equal(
    interpret("startup events next week", now, previous).criteria.admission,
    null,
  );
});
test("judgments cannot return unknown or duplicate IDs or override hard filters and Pulse priority", async () => {
  const pulse = [
    {
      id: "d62ddcdb-0faa-4da8-88ce-5a66c6ad9dee",
      title: "Tech meetup",
      start_datetime: "2026-11-10T12:30:00Z",
      status: "approved",
      is_free: true,
      tags: ["Technology"],
    },
  ];
  const bp = [
    {
      title: "Tech workshop",
      date: "2026-11-10",
      dateLabel: "November 10",
      url: "https://example.org/bp",
      registration: "https://example.org/bp",
      origin: "Buffalo Projects",
      admission: "free",
      search: "tech",
    },
    {
      title: "Paid tech event",
      date: "2026-11-10",
      url: "https://example.org/paid",
      origin: "Buffalo Projects",
      admission: "paid",
      search: "tech",
    },
  ];
  const result = await searchEvents(
    "free tech events tomorrow",
    now,
    undefined,
    {
      cache: new SourceCache(),
      nights: async () => [],
      pulse: async () => pulse,
      buffalo: async () => bp,
      judge: async (_criteria, candidates) => {
        assert.equal(
          candidates.some((event) => event.admission === "paid"),
          false,
        );
        return [
          "https://invented.org:event",
          "https://example.org/paid:2026-11-10",
          "https://example.org/bp:2026-11-10",
          "https://example.org/bp:2026-11-10",
        ];
      },
    },
  );
  assert.equal(result.matches.length, 2);
  assert.equal(result.matches[0].origin, "WNY Pulse");
  assert.equal(
    result.matches.some((event) => event.admission === "paid"),
    false,
  );
});

test("ordinary recommendation wording preserves requested count and distinct events", () => {
  const parsed = interpret("give me 5 different events i should go see", now);
  assert.equal(parsed.help, undefined);
  assert.equal(parsed.criteria.limit, 5);
  assert.equal(parsed.criteria.distinct, true);
  assert.equal(parsed.criteria.topic, "all");
});

test("recommendation phrases are accepted while unknown real constraints still ask for clarification", () => {
  for (const text of [
    "give me five different events i should go see",
    "suggest 5 unique events worth checking out",
    "recommend 5 events I could attend",
    "show me 5 distinct tech events this week",
  ]) {
    const parsed = interpret(text, now);
    assert.equal(parsed.help, undefined, text);
    assert.equal(parsed.criteria.limit, 5, text);
  }
  assert.ok(interpret("give me 5 different events within 2 miles", now).help);
  assert.deepEqual(
    interpret("recommend 5 tech events with pizza", now).ignored,
    ["pizza"],
  );
  assert.equal(
    interpret("tech events this Saturday at", now).criteria.topic,
    "tech",
  );
});

test("different events excludes repeat occurrences without discarding distinct organizers", async () => {
  const rows = [
    {
      title: "Tech meetup",
      organizer: "Host A",
      date: "2026-11-10",
      url: "https://example.org/a?date=10",
      registration: "https://example.org/a",
      search: "tech",
      origin: "Buffalo Projects",
    },
    {
      title: "Tech meetup",
      organizer: "Host A",
      date: "2026-11-12",
      url: "https://example.org/a?date=12",
      registration: "https://example.org/a",
      search: "tech",
      origin: "Buffalo Projects",
    },
    {
      title: "Tech meetup",
      organizer: "Host B",
      date: "2026-11-12",
      url: "https://example.org/b",
      registration: "https://example.org/b",
      search: "tech",
      origin: "Buffalo Projects",
    },
  ];
  const options = {
    cache: new SourceCache(),
    nights: async () => [],
    pulse: async () => [],
    buffalo: async () => rows,
  };
  const distinct = await searchEvents(
    "give me 5 different events i should go see",
    now,
    undefined,
    options,
  );
  assert.equal(distinct.matches.length, 2);
  assert.equal(distinct.matches[0].organizer, "Host A");
  assert.equal(distinct.matches[1].organizer, "Host B");
  const occurrences = await searchEvents(
    "show me events this week",
    now,
    undefined,
    options,
  );
  assert.equal(occurrences.matches.length, 3);
});

test("our build nights lead the lists they match, answer build-night questions alone, and end at 9 PM", async () => {
  const night = (date) => ({
    sourceId: "buffalo-projects-build-nights",
    title: "Buffalo Projects build night",
    date,
    dateLabel: "Tue, 6–9 PM",
    organizer: "Buffalo Projects",
    location: "469 Franklin Street, Buffalo, NY",
    format: "in-person",
    admission: "free",
    url: "https://buffaloprojects.com/cohorts/october-13",
    registration: "https://buffaloprojects.com/cohorts/october-13",
    origin: "Buffalo Projects",
    own: true,
    search: "build night builder startup founder tech networking side project",
  });
  const other = {
    sourceId: "x",
    title: "Robotics meetup",
    date: "2026-11-10",
    dateLabel: "Tue",
    organizer: "Host",
    location: "Buffalo",
    format: "in-person",
    admission: null,
    url: "https://example.org/robots",
    registration: "https://example.org/robots",
    origin: "Buffalo Projects",
    search: "tech",
  };
  let otherReads = 0;
  const options = () => ({
    cache: new SourceCache(),
    pulse: async () => {
      otherReads += 1;
      return { rows: [] };
    },
    buffalo: async () => {
      otherReads += 1;
      return [other];
    },
    nights: async () => [night("2026-11-10"), night("2026-11-17")],
  });
  const tech = await searchEvents(
    "tech events this week",
    now,
    undefined,
    options(),
  );
  assert.deepEqual(
    tech.matches.map((event) => event.title),
    ["Buffalo Projects build night", "Robotics meetup"],
  );

  otherReads = 0;
  const ours = await searchEvents(
    { topic: "all", from: "2026-11-09", to: "2026-12-06", ours: true },
    now,
    undefined,
    options(),
  );
  assert.deepEqual(
    ours.matches.map((event) => event.date),
    ["2026-11-10", "2026-11-17"],
  );
  assert.equal(otherReads, 0);
  assert.deepEqual(ours.notes, []);

  const late = await searchEvents(
    { topic: "all", from: "2026-11-10", to: "2026-11-20", ours: true },
    new Date("2026-11-11T02:30:00Z"),
    undefined,
    options(),
  );
  assert.deepEqual(
    late.matches.map((event) => event.date),
    ["2026-11-17"],
  );
});

test("reads our build nights from the Tuesday calendar, skipping its EXDATEs", async () => {
  const { readBuildNights } = await import("./searchSources.mjs");
  const calendar = [
    "BEGIN:VCALENDAR",
    "BEGIN:VTIMEZONE",
    "BEGIN:DAYLIGHT",
    "DTSTART:19700308T020000",
    "END:DAYLIGHT",
    "END:VTIMEZONE",
    "BEGIN:VEVENT",
    "DTSTART;TZID=America/New_York:20261013T180000",
    "DTEND;TZID=America/New_York:20261013T210000",
    "RRULE:FREQ=WEEKLY;BYDAY=TU",
    "EXDATE;TZID=America/New_York:20261222T180000",
    "LOCATION:469 Franklin Street\\, Buffalo\\, NY",
    "DESCRIPTION:Every Tuesday\\, come build. Free.",
    "URL:https://buffaloprojects.com/tuesdays",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const rows = await readBuildNights(
    { from: "2026-12-10", to: "2026-12-31" },
    async () => new Response(calendar),
  );
  assert.deepEqual(
    rows.map(({ date, dateLabel }) => [date, dateLabel]),
    [
      ["2026-12-15", "Tue, Dec 15, 6–9 PM"],
      ["2026-12-29", "Tue, Dec 29, 6–9 PM"],
    ],
  );
  assert.equal(rows[0].location, "469 Franklin Street, Buffalo, NY");
  assert.equal(rows[0].admission, "free");
  assert.equal(rows[0].url, "https://buffaloprojects.com/tuesdays");
});
