import { afterEach, describe, expect, it, vi } from "vitest";

import { readBuffaloAnswer, readBuffaloRows } from "@/intent/readRows";
import { prepare } from "./model/data";
import { buffaloRowsSchema } from "@/intent/rows";

import * as eventReads from "@/events/readContext";
import * as jobReads from "@/jobs/jobsSnapshot";
import type { JobsSnapshot } from "@/jobs/organizationRecord";
import { readPublicJobs } from "@/jobs/read";
import { JOBS_SNAPSHOT_READ_AT as NOW } from "@/test/jobsSnapshotClock";
import {
  BUNDLED_JOBS,
  bundledEventContext,
  jobsWith,
} from "@/test/publishedReads";
import { todayIso } from "@/time/buffaloDate";

const TODAY = todayIso(NOW);

function open({
  jobs = BUNDLED_JOBS,
  events = bundledEventContext(TODAY),
}: {
  jobs?: JobsSnapshot;
  events?: eventReads.EventReadContext;
} = {}) {
  vi.spyOn(jobReads, "readJobsSnapshot").mockResolvedValue(jobs);
  vi.spyOn(eventReads, "readEventContext").mockResolvedValue(events);
}
afterEach(() => vi.restoreAllMocks());

describe("everything open in Buffalo, as rows", () => {
  it("has every opening the public pages have, in one shape", async () => {
    open();
    const rows = await readBuffaloRows(NOW);
    expect(rows.jobs).toHaveLength(
      readPublicJobs(NOW, BUNDLED_JOBS).jobs.length,
    );
    expect(rows.jobs.length).toBeGreaterThan(0);
    expect(rows.events.length).toBeGreaterThan(0);
    expect(rows.today).toBe(TODAY);
    // The browser checks the same shape, and loses nothing by it.
    expect(buffaloRowsSchema.parse(rows)).toEqual(rows);
    for (const [title, , , pay, , , , , , , , , , apply] of rows.jobs) {
      expect(title).not.toBe("");
      expect(apply).toMatch(/^https?:/u);
      expect(pay === null || /^an? /u.test(pay[1])).toBe(true);
    }
    expect(rows.events.every((event) => event[3] >= TODAY)).toBe(true);
    expect(prepare(rows).ix.job.ids).toHaveLength(rows.jobs.length);
  });

  it("answers the same object until something changes", async () => {
    open();
    const first = await readBuffaloRows(NOW);
    expect(await readBuffaloRows(NOW)).toBe(first);
    vi.restoreAllMocks();
    // One closed by its employer: gone from the next read, not the next day.
    open({ jobs: jobsWith({ jobs: BUNDLED_JOBS.jobs.slice(1) }) });
    const next = await readBuffaloRows(NOW);
    expect(next).not.toBe(first);
  });

  it("leaves out an employer that asked to be, wherever its name is", async () => {
    const [run] = BUNDLED_JOBS.sourceRuns;
    const context = bundledEventContext(TODAY);
    const soon = context.events.find((event) => event.host);
    if (!run || !soon) {
      throw new Error("The fixture has no source run or event");
    }
    open({
      jobs: jobsWith({
        generatedAt: BUNDLED_JOBS.generatedAt,
        sourceRuns: [
          { ...run, status: "failed", organization: "Floe" },
          { ...run, status: "failed", organization: "Somewhere else" },
          { ...run, status: "retained", lastSuccessfulAt: null },
        ],
      }),
      events: {
        ...context,
        version: "opt-out",
        events: context.events.flatMap((event) => [
          event,
          { ...event, id: `${event.id}-floe`, host: "Floe" },
        ]),
      },
    });
    const rows = await readBuffaloRows(NOW);
    expect(rows.employers.of).toBe(3);
    expect(rows.employers.bad.map(({ n }) => n)).toEqual([
      "Somewhere else",
      run.organization,
    ]);
    expect(rows.employers.bad[1]?.last).toBe("");
    expect(rows.events.length).toBeGreaterThan(0);
    const names = [
      ...rows.jobs.map((job) => job[1]),
      ...rows.events.map((event) => event[1]),
      ...rows.funding.map(({ org }) => org),
      ...rows.places.map(({ name }) => name),
      ...Object.keys(rows.marks),
    ];
    expect(names.filter((name) => /^floe\b/iu.test(name))).toEqual([]);
  });

  it("is written once, and names the answer by what it says", async () => {
    open();
    const answer = await readBuffaloAnswer(NOW);
    expect(await readBuffaloAnswer(NOW)).toBe(answer);
    expect(JSON.parse(answer.json)).toEqual(await readBuffaloRows(NOW));
    expect(answer.etag).toMatch(/^W\/"[\w-]{27}"$/u);
    vi.restoreAllMocks();
    open({ jobs: jobsWith({ jobs: BUNDLED_JOBS.jobs.slice(5) }) });
    expect((await readBuffaloAnswer(NOW)).etag).not.toBe(answer.etag);
  });
});
