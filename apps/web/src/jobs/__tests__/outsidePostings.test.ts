import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { collectConfiguredSource } from "../acquisition";
import { JOB_COLLECTOR_CONFIGS } from "../collectorConfigs";
import {
  fileOutsidePostings,
  OUTSIDE_RULE_FILES,
  outsideRulesFingerprint,
  TOWNS_ELSEWHERE,
} from "../outsidePostings";
import { refreshJobs, type JobsRefreshInput } from "../refreshJobs";
import type { PublishedJobsSnapshot } from "../schema";

import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { HostThrottle } from "@/lib/http/hostThrottle";
import { allowAllRobots } from "@/lib/http/robots";
import { isWnyLocationText } from "@/places/geography";
import { DAY_MS } from "@/time/duration";

const SOURCE_ROOT = join(import.meta.dirname, "..", "..");
const config = JOB_COLLECTOR_CONFIGS.find(
  (each) => each.organization === "Rochester Regional Health",
)!;
const START = Date.parse("2026-12-01T12:17:00.000Z");
const LOCAL = 6;
const OUTSIDE = 60;

interface Posting {
  city: string | null;
  /** The whole jobLocation, when a town and state aren't what it states. */
  jobLocation?: object;
  status?: number;
  lastmod?: string;
}

/** The employer's site, by requisition number; no request leaves the process. */
let site: Map<number, Posting>;
let sitemapStatus: number;
let folder: string;
let memoryPath: string;

const pageUrl = (id: number) =>
  `https://careers.rochesterregional.org/career-opportunities/req_${id}/nurse/`;

function answer(url: string): { status: number; body: string } {
  if (url.endsWith(".xml")) {
    const entries = [...site].map(
      ([id, { lastmod }]) =>
        `<url><loc>${pageUrl(id)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`,
    );
    return {
      status: sitemapStatus,
      body: `<urlset>${entries.join("")}</urlset>`,
    };
  }
  const id = Number(/req_(\d+)/u.exec(url)?.[1]);
  const posting = site.get(id)!;
  const body = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "JobPosting",
    identifier: `REQ_${id}`,
    title: `Nurse ${id}`,
    hiringOrganization: { name: "Rochester Regional Health Careers" },
    description: "Care for patients.",
    datePosted: "2026-11-20",
    jobLocation:
      posting.jobLocation ??
      (posting.city
        ? { address: { addressLocality: posting.city, addressRegion: "NY" } }
        : undefined),
  });
  return {
    status: posting.status ?? 200,
    body: `<script type="application/ld+json">${body}</script>`,
  };
}

/** One refresh of this source on `day`; `remembers` false reads as before. */
async function run(
  day: number,
  existing: PublishedJobsSnapshot | null = null,
  {
    remembers = true,
    stopAfter = Infinity,
    stopped,
  }: { remembers?: boolean; stopAfter?: number; stopped?: () => void } = {},
) {
  const pages: number[] = [];
  const options: CollectorFetchOptions = {
    robots: allowAllRobots,
    retries: 0,
    throttle: new HostThrottle(() => ({ concurrency: 1, minIntervalMs: 0 })),
    fetcher: async (url) => {
      const id = /req_(\d+)/u.exec(url)?.[1];
      if (id) {
        pages.push(Number(id));
      }
      if (pages.length > stopAfter) {
        // Stands in for the process dying: nothing after this page happens.
        stopped?.();
        return new Promise(() => undefined);
      }
      const { status, body } = answer(url);
      return new Response(body, { status });
    },
  };
  const now = new Date(START + day * DAY_MS);
  const input: JobsRefreshInput = {
    collectSource: (each) => collectConfiguredSource(each, options),
    now,
    options: {
      sourceId: config.sourceId,
      baselineDir: null,
      dryRun: true,
      validateOnly: false,
      acceptGrowth: false,
      acceptDrop: false,
    },
    existing,
    ledger: null,
    previousDescriptions: [],
    run: null,
    extractionCache: {
      read: vi.fn().mockResolvedValue(undefined),
      write: vi.fn(),
    },
  };
  if (remembers) {
    input.outsidePostings = fileOutsidePostings(memoryPath, SOURCE_ROOT, now);
  }
  const result = await refreshJobs(input);
  return {
    pages,
    snapshot: result.snapshot!,
    report: result.report,
    run: result.report.sourceRuns.find(
      (each) => each.sourceId === config.sourceId,
    )!,
  };
}

const titles = (snapshot: PublishedJobsSnapshot) =>
  snapshot.jobs.map((job) => job.title);

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "outside-postings-"));
  memoryPath = join(folder, "cache", "outside-postings.json");
  sitemapStatus = 200;
  site = new Map(
    Array.from({ length: LOCAL + OUTSIDE }, (_, id) => [
      id,
      { city: id < LOCAL ? "Batavia" : "Rochester" },
    ]),
  );
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

/** A site read on two days running, the second of them day 0. */
const learn = async () => run(0, (await run(-1)).snapshot);

describe("postings known to be outside Western New York", () => {
  it("reads local, new and a seventh of the rest, and publishes and counts the same", async () => {
    const first = await learn();
    expect(first.pages).toHaveLength(LOCAL + OUTSIDE);
    site.set(900, { city: "Batavia" });
    site.set(901, { city: "Rochester" });
    const second = await run(1, first.snapshot);
    expect(second.pages).toHaveLength(LOCAL + Math.ceil(OUTSIDE / 7) + 2);
    expect(second.report.knownOutside).toEqual({
      [config.sourceId]: OUTSIDE - Math.ceil(OUTSIDE / 7),
    });

    const everyPage = await run(1, first.snapshot, { remembers: false });
    expect(everyPage.pages).toHaveLength(LOCAL + OUTSIDE + 2);
    expect(second.snapshot).toEqual(everyPage.snapshot);
    expect(second.run).toMatchObject({
      status: "healthy",
      observed: LOCAL + OUTSIDE + 2,
      published: LOCAL + 1,
    });
  });

  it("notices a posting that moves here within 7 daily runs, and one that moves away the same day", async () => {
    let { snapshot } = await learn();
    site.set(LOCAL + OUTSIDE - 1, { city: "Medina" });
    site.set(0, { city: "Rochester" });
    ({ snapshot } = await run(1, snapshot));
    expect(titles(snapshot)).not.toContain("Nurse 0");
    let noticedOn = 0;
    for (let day = 2; day <= 7 && !noticedOn; day += 1) {
      ({ snapshot } = await run(day, snapshot));
      noticedOn = titles(snapshot).includes(`Nurse ${LOCAL + OUTSIDE - 1}`)
        ? day
        : 0;
    }
    expect(noticedOn).toBeGreaterThan(1);
  });

  it.each([
    ["on an otherwise clean day", 200],
    ["on a day another page failed", 500],
  ])(
    "has local postings back the next day after one bad read %s",
    async (_, status) => {
      for (let id = 0; id < 45; id += 1) {
        site.set(id, { city: "Batavia" });
      }
      const first = await learn();
      for (let id = 0; id < 6; id += 1) {
        site.set(id, { city: "Rochester" });
      }
      site.set(60, { city: "Rochester", status });
      const bad = await run(1, first.snapshot);
      for (let id = 0; id < 6; id += 1) {
        site.set(id, { city: "Batavia" });
      }
      site.set(60, { city: "Rochester" });
      const next = await run(2, bad.snapshot);
      expect(next.run).toMatchObject({ status: "healthy", published: 45 });
    },
  );

  it("protects a published posting even when the file was lost", async () => {
    const first = await learn();
    rmSync(memoryPath);
    site.set(5, { city: "Rochester" });
    const bad = await run(1, first.snapshot);
    site.set(5, { city: "Batavia" });
    expect(titles((await run(2, bad.snapshot)).snapshot)).toContain("Nurse 5");
  });

  it.each([
    ["two days running", [1, 2]],
    ["for six days", [1, 2, 3, 4, 5, 6]],
    ["either side of midnight", [1 + 16.55 / 24, 1 + 16.89 / 24]],
  ])("has a local posting back after bad reads %s", async (_, badDays) => {
    let { snapshot } = await learn();
    site.set(5, { city: "Rochester" });
    for (const day of badDays) {
      ({ snapshot } = await run(day, snapshot));
    }
    site.set(5, { city: "Batavia" });
    ({ snapshot } = await run(Math.ceil(badDays.at(-1)!) + 1, snapshot));
    expect(titles(snapshot)).toContain("Nurse 5");
  });

  it("never skips a posting that was local while the sitemap lists it", async () => {
    let { snapshot } = await learn();
    site.set(5, { city: "Rochester" });
    for (let day = 1; day <= 20; day += 1) {
      const next = await run(day, snapshot);
      expect(next.pages).toContain(5);
      ({ snapshot } = next);
    }
  });

  it("reads a new posting again the next day before believing it is elsewhere", async () => {
    let { snapshot } = await learn();
    site.set(900, { city: "Rochester" });
    site.set(901, { city: "Rochester" });
    ({ snapshot } = await run(1, snapshot));
    // A second run the same day is no second opinion.
    ({ snapshot } = await run(1.1, snapshot));
    site.set(900, { city: "Batavia" });
    const second = await run(2, snapshot);
    expect(titles(second.snapshot)).toContain("Nurse 900");
    expect(second.pages).toContain(901);
    expect((await run(3, second.snapshot)).pages).not.toContain(901);
  });

  it.each([2, 29])(
    "remembers a posting was local when it leaves the sitemap and is misread on day %i",
    async (back) => {
      let { snapshot } = await learn();
      site.delete(5);
      ({ snapshot } = await run(1, snapshot));
      site.set(5, { city: "Rochester" });
      ({ snapshot } = await run(back, snapshot));
      site.set(5, { city: "Batavia" });
      ({ snapshot } = await run(back + 1, snapshot));
      expect(titles(snapshot)).toContain("Nurse 5");
    },
  );

  it.each([
    "Multiple Locations",
    "Various",
    "Monroe County",
    "Finger Lakes Region",
    "Upstate New York",
    "Rochester/Batavia",
    "Remote",
    "See Description",
    "Main",
    "Greater Rochester",
  ])("never remembers a page whose town is %j", async (city) => {
    site.set(20, { city });
    await learn();
    site.set(20, { city: "Medina" });
    expect(titles((await run(1)).snapshot)).toContain("Nurse 20");
  });

  it.each([
    ["only a state", { address: { addressRegion: "NY" } }],
    ["a state as its town", { address: { addressLocality: "NY" } }],
    [
      "a state as its town and state",
      { address: { addressLocality: "New York", addressRegion: "NY" } },
    ],
    ["only a zip", { address: { postalCode: "14020" } }],
    [
      "a zip as its town",
      { address: { addressLocality: "14020", addressRegion: "NY" } },
    ],
    [
      "only a street",
      { address: { streetAddress: "127 North Street", addressRegion: "NY" } },
    ],
    [
      "a street as its town",
      {
        address: { addressLocality: "127 North Street", addressRegion: "NY" },
      },
    ],
    ["only a building", { name: "Main Campus" }],
  ])("never remembers a page that gives %s", async (_, jobLocation) => {
    site.set(20, { city: null, jobLocation });
    await learn();
    site.set(20, { city: "Medina" });
    expect(titles((await run(1)).snapshot)).toContain("Nurse 20");
  });

  it("reads everything once a week passes without a run", async () => {
    await learn();
    expect((await run(7)).pages).toHaveLength(LOCAL + OUTSIDE);
  });

  it("reads a posting again when the sitemap changes its date", async () => {
    for (const [id, posting] of site) {
      site.set(id, { ...posting, lastmod: "2026-11-20" });
    }
    await learn();
    site.set(60, { city: "Medina", lastmod: "2026-12-02" });
    const { pages, snapshot } = await run(1);
    expect(pages).toContain(60);
    expect(pages.length).toBeLessThan(OUTSIDE);
    expect(titles(snapshot)).toContain("Nurse 60");
  });

  it("never remembers a page that failed, or one that names no place", async () => {
    site.set(20, { city: "Rochester", status: 500 });
    site.set(21, { city: null });
    await learn();
    site.set(20, { city: "Medina" });
    site.set(21, { city: "Medina" });
    const { snapshot } = await run(1);
    expect(titles(snapshot)).toEqual(
      expect.arrayContaining(["Nurse 20", "Nurse 21"]),
    );
  });

  it("keeps what it knew when the sitemap can't be read", async () => {
    await learn();
    const before = readFileSync(memoryPath, "utf8");
    sitemapStatus = 503;
    expect((await run(1)).run.status).toBe("failed");
    expect(readFileSync(memoryPath, "utf8")).toBe(before);
  });

  it.each(["", "{", "[]", '{"x":{"rules":1}}', "null"])(
    "reads everything when the file holds %j",
    async (contents) => {
      await learn();
      writeFileSync(memoryPath, contents);
      expect((await run(1)).pages).toHaveLength(LOCAL + OUTSIDE);
      expect((await run(2)).pages).toHaveLength(LOCAL + OUTSIDE);
      expect((await run(3)).pages.length).toBeLessThan(OUTSIDE);
    },
  );

  it("leaves the last good file alone when a run dies partway", async () => {
    const dies = (day: number) =>
      new Promise<void>((stopped) => {
        void run(day, null, { stopAfter: 3, stopped });
      });
    await dies(0);
    expect(existsSync(memoryPath)).toBe(false);
    await learn();
    const before = readFileSync(memoryPath, "utf8");
    await dies(1);
    expect(readFileSync(memoryPath, "utf8")).toBe(before);
  });

  it("reads everything again after a scan the drop guard held back", async () => {
    // Enough local postings for the guard to watch the source.
    for (let id = 0; id < 30; id += 1) {
      site.set(id, { city: "Batavia" });
    }
    const first = await learn();
    for (let id = 0; id < 15; id += 1) {
      site.set(id, { city: "Rochester" });
    }
    const held = await run(1, first.snapshot);
    expect(held.run.reason).toContain("suspicious drop (postings 30 to 15)");
    expect(held.snapshot.jobs).toHaveLength(30);
    for (let id = 0; id < 15; id += 1) {
      site.set(id, { city: "Batavia" });
    }
    const recovered = await run(2, held.snapshot);
    expect(recovered.pages).toHaveLength(LOCAL + OUTSIDE);
    expect(recovered.run).toMatchObject({ status: "healthy", published: 30 });
  });

  it("forgets everything when the place rules, the parser or the source change", async () => {
    const read = (file: string) =>
      readFileSync(join(SOURCE_ROOT, file), "utf8");
    const today = outsideRulesFingerprint(read);
    for (const changed of OUTSIDE_RULE_FILES) {
      expect(
        outsideRulesFingerprint((file) =>
          file === changed ? `${read(file)}\n` : read(file),
        ),
      ).not.toBe(today);
    }
    const listed = Array.from({ length: 42 }, (_, id) => ({
      url: pageUrl(id),
      lastmod: null,
    }));
    const reads = listed.map(({ url }) => ({
      url,
      place: "outside" as const,
      published: false,
    }));
    const skippedOn = (day: number, rules: string) => {
      const memory = fileOutsidePostings(
        memoryPath,
        SOURCE_ROOT,
        new Date(START + day * DAY_MS),
      );
      const source = memory.forSource("source", rules);
      const { size } = source.skip(listed);
      source.remember(reads);
      memory.save();
      return size;
    };
    expect([0, 1, 2].map((day) => skippedOn(day, "rules"))).toEqual([0, 0, 36]);
    // One read under the new rules, agreeing with the old ones, is enough.
    expect([3, 4].map((day) => skippedOn(day, "new rules"))).toEqual([0, 36]);
  });

  it("lists no Western New York town as being elsewhere", () => {
    expect(
      TOWNS_ELSEWHERE.filter((town) => isWnyLocationText(`${town}, NY`)),
    ).toEqual([]);
  });
});
