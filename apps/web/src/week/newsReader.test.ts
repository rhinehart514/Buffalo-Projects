// @vitest-environment node
import type { Auth } from "firebase-admin/auth";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { NEWS_TOPICS, readCursor, writeCursor, type NewsTopic } from "./news";
import { NoSuchSearch, readNews, type NewsQuery } from "./newsReader";

import type { FirstSeenLedger } from "@/changes/firstSeen";
import { jobPath } from "@/jobs/publicPresentation";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { jobItem } from "@/listings/resolve";
import { savedIdOf } from "@/next-steps/savedId";
import { buildLocalSearchIntent } from "@/search/publicSearch";
import { adminDb } from "@/services/firebaseAdmin";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
const DAY_ONE = "2026-10-20T11:00:00.000Z";
const DAY_TWO = "2026-10-21T11:00:00.000Z";
let fixture = createFirestoreFixture();

beforeEach(() => {
  // The day the sample was read, so its jobs are still current.
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  fixture = createFirestoreFixture();
  Object.defineProperty(adminDb, "collection", {
    configurable: true,
    value: (path: string) => fixture.db.collection(path),
  });
});
afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(adminDb, "collection");
});

/** A ledger that has only these jobs; the rest have no first-seen time. */
function ledger(updatedAt: string, seen: Record<string, string> = {}) {
  return {
    updatedAt,
    jobs: Object.fromEntries(
      Object.entries(seen).map(([id, firstSeenAt]) => [
        id,
        { firstSeenAt, removedAt: null },
      ]),
    ),
    events: {},
    liveness: {},
  } satisfies FirstSeenLedger;
}

const search = (uid: string, id: string, query: string) =>
  fixture.seed(`builders/${uid}/savedSearches/${id}`, {
    query,
    intent: buildLocalSearchIntent(query),
    mode: "local",
    layers: ["job"],
    createdAt: "2026-10-01T00:00:00.000Z",
  });

const news = (
  query: Partial<NewsQuery> & { topics: readonly NewsTopic[] },
  seen: FirstSeenLedger = ledger(DAY_ONE),
  uid = "ana",
) =>
  readNews(
    fixture.db,
    // SAFETY: nothing read here touches sign-in.
    {} as Auth,
    uid,
    { cursor: null, ...query },
    NOW,
    seen,
  );

const engineers = PUBLISHED_JOBS_SNAPSHOT.jobs.filter(
  (job) => job.id && /\bengineer\b/iu.test(job.title),
);

it("tells a new match once, with its source, and nothing before the start", async () => {
  search("ana", "roles", "engineer");
  search("ana", "software", "software engineer");
  const start = await news({ topics: ["match"] }, ledger(DAY_ONE));
  expect(start).toMatchObject({ news: [], more: false, missed: false });

  const [older, newer] = engineers;
  const refreshed = ledger(DAY_TWO, {
    [older!.id!]: DAY_ONE,
    [newer!.id!]: DAY_TWO,
  });
  const next = await news(
    { topics: ["match"], cursor: start.cursor },
    refreshed,
  );
  expect(next.news).toMatchObject([
    {
      topic: "match",
      at: DAY_TWO,
      data: {
        kind: "job",
        title: newer!.title,
        url: expect.stringMatching(/^https:\/\/.+\/jobs\//u),
        sourceUrl: expect.stringMatching(/^https?:\/\//u),
        firstSeenAt: DAY_TWO,
      },
    },
  ]);
  // The same cursor always answers the same; the next one says nothing.
  expect(
    await news({ topics: ["match"], cursor: start.cursor }, refreshed),
  ).toEqual(next);
  expect(
    await news({ topics: ["match"], cursor: next.cursor }, refreshed),
  ).toMatchObject({ news: [], missed: false });
});

it("tells one role once however many searches it matches, and pages the rest", async () => {
  search("ana", "roles", "engineer");
  search("ana", "again", "engineer");
  const start = await news({ topics: ["match"] });
  const refreshed = ledger(
    DAY_TWO,
    Object.fromEntries(engineers.map((job) => [job.id!, DAY_TWO])),
  );
  const whole = await news(
    { topics: ["match"], cursor: start.cursor },
    refreshed,
  );
  expect(whole.news.length).toBeGreaterThan(1);
  for (const { data } of whole.news) {
    expect(data).toMatchObject({
      searches: expect.arrayContaining([
        { id: "roles", query: "engineer" },
        { id: "again", query: "engineer" },
      ]),
    });
  }
  const paged: string[] = [];
  let { cursor } = start;
  let more = true;
  while (more) {
    const page = await news({ topics: ["match"], cursor, limit: 1 }, refreshed);
    expect(page.news).toHaveLength(1);
    paged.push(...page.news.map(({ id }) => id));
    ({ cursor, more } = page);
  }
  expect(new Set(paged).size).toBe(paged.length);
  expect(paged).toEqual(whole.news.map(({ id }) => id));
});

it("reads only the person's own searches", async () => {
  search("ben", "bens", "engineer");
  const { cursor } = await news({ topics: ["match"] });
  const refreshed = ledger(DAY_TWO, { [engineers[0]!.id!]: DAY_TWO });
  expect((await news({ topics: ["match"], cursor }, refreshed)).news).toEqual(
    [],
  );
  expect(
    (await news({ topics: ["match"], cursor }, refreshed, "ben")).news,
  ).toHaveLength(1);
  await expect(news({ topics: ["match"], search: "bens" })).rejects.toThrow(
    NoSuchSearch,
  );
});

it("tells a change to something saved once, and what they save already changed not at all", async () => {
  const job = PUBLISHED_JOBS_SNAPSHOT.jobs.find((one) => jobItem(one).detail)!;
  const { date, title, organization } = jobItem(job);
  const id = savedIdOf(jobPath(job))!;
  const save = (detail: string) =>
    fixture.seed(`builders/ana/savedOpportunities/${id}`, {
      kind: "job",
      title,
      organization,
      summary: "",
      location: "",
      facts: ["As it was"],
      href: jobPath(job),
      savedAt: "2026-10-10T12:00:00.000Z",
      watched: { kind: "opening", date, detail },
    });
  save(jobItem(job).detail!);
  const start = await news({ topics: ["saved"] });
  save("$1/hr");
  const changed = await news({ topics: ["saved"], cursor: start.cursor });
  expect(changed.news).toMatchObject([
    {
      topic: "saved",
      data: {
        kind: "job",
        title,
        change: "changed",
        changed: ["new pay"],
        was: ["As it was"],
        sourceUrl: expect.stringMatching(/^https?:\/\//u),
      },
    },
  ]);
  for (const cursor of [changed.cursor, null]) {
    expect((await news({ topics: ["saved"], cursor })).news).toEqual([]);
  }
  expect(
    (await news({ topics: ["saved"], cursor: start.cursor }, undefined, "ben"))
      .news,
  ).toEqual([]);
});

it("tells a program that wasn't open before, and only one they asked for", async () => {
  const { cursor } = await news({ topics: ["funding"] });
  const [, ...known] = readCursor(cursor)!.funding!;
  const before = writeCursor({ funding: known });
  const opened = await news({ topics: ["funding"], cursor: before });
  expect(opened.news).toMatchObject([
    {
      topic: "funding",
      data: { sourceUrl: expect.stringMatching(/^https:\/\//u) },
    },
  ]);
  expect(
    (await news({ topics: ["funding"], cursor: opened.cursor })).news,
  ).toEqual([]);

  // Passed over by a filter, it doesn't turn up later as if it had just opened.
  const filtered = await news({
    topics: ["funding"],
    cursor: before,
    funding: { query: "nothing says these words" },
  });
  expect(filtered.news).toEqual([]);
  expect(
    (await news({ topics: ["funding"], cursor: filtered.cursor })).news,
  ).toEqual([]);
});

it("starts over and says so when a cursor can't be read or lacks a topic", async () => {
  const { cursor } = await news({ topics: NEWS_TOPICS });
  expect(await news({ topics: NEWS_TOPICS, cursor })).toMatchObject({
    news: [],
    missed: false,
  });
  for (const bad of [`${cursor}x`, writeCursor({ funding: [] })]) {
    const answer = await news({ topics: ["match", "saved"], cursor: bad });
    expect(answer).toMatchObject({ news: [], missed: true });
    expect(readCursor(answer.cursor)).toMatchObject({ match: { at: DAY_ONE } });
  }
});
