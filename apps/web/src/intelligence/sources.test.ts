import { describe, expect, it, vi } from "vitest";

import {
  createPublicCorpusReader,
  fromPublishedBuffalo,
  type SourceDependencies,
} from "./sources";
import { fixtureTime } from "./tests/fixtures";

import type { PublishedBuffaloRead } from "@/composition/publicReads";

const published: PublishedBuffaloRead = {
  jobsEvidence: { status: "current", checkedAt: "2026-09-01" },
  jobs: [
    {
      id: "fixture-job",
      title: "CAD designer",
      description: "Synthetic job",
      employer: "Fixture employer",
      organizationId: "reviewed-org-id",
      location: "Buffalo",
      city: "Buffalo",
      pay: null,
      deadline: null,
      applicationUrl: "https://fixture.invalid/apply",
      sourceId: "fixture-jobs",
      sourceUrl: "https://fixture.invalid/jobs",
      sourceName: "Source employer",
      checkedAt: "2026-09-01",
      detailPath: "/jobs/fixture-job",
      employerPath: "/jobs/employer/fixture",
      locationPath: "/jobs/location/buffalo",
      sectorPath: "/jobs/sector/manufacturing",
    },
  ],
  events: [
    {
      id: "fixture-event",
      seriesKey: "fixture-series",
      name: "CAD workshop",
      host: "Fixture host",
      organizationId: "reviewed-org-id",
      venue: "Buffalo",
      placeId: "reviewed-place-id",
      audience: "Builders",
      type: "Workshop",
      dateOrCadence: "September 27, 2026",
      startDate: "2026-09-27",
      upcomingDate: "2026-09-27",
      timing: null,
      builderFit: null,
      isRecurring: false,
      sourceId: "fixture-events",
      sourceUrl: "https://fixture.invalid/events",
      checkedAt: "2026-09-15",
      detailPath: "/events/fixture",
      imagePath: null,
      imageAlt: null,
      imageSourceUrl: null,
    },
  ],
};
function dependencies(overrides: SourceDependencies = {}): SourceDependencies {
  return {
    jobs: () => published.jobs,
    events: () => published.events,
    getJob: (id) => published.jobs.find((job) => job.id === id) ?? null,
    getEvent: (id) => published.events.find((event) => event.id === id) ?? null,
    listAsks: async () => ({ asks: [], nextCursor: null }),
    getAsk: async () => null,
    listExhibits: async () => ({ exhibits: [], nextCursor: null }),
    getExhibit: async () => null,
    listOutputs: async () => ({ outputs: [], nextCursor: null }),
    getOutput: async () => null,
    listSpaces: async () => [],
    getSpace: async () => null,
    ...overrides,
  };
}
describe("source domain adapters", () => {
  it("uses existing canonical organization and place references", () => {
    const records = fromPublishedBuffalo(published);
    expect(records).toHaveLength(2);
    expect(records[0]?.relations[0]?.targetId).toBe("reviewed-org-id");
    expect(records[1]?.relations.map((relation) => relation.targetId)).toEqual([
      "reviewed-org-id",
      "reviewed-place-id",
    ]);
  });
  it("does not stamp old source evidence with query time", () => {
    const records = fromPublishedBuffalo(published);
    expect(records[0]?.evidence[0]?.observedAt).toBe(
      "2026-09-01T00:00:00.000Z",
    );
    expect(records[0]?.evidence[0]?.observedAt).not.toBe(
      fixtureTime.toISOString(),
    );
  });
  it("omits missing source URLs and unscheduled recurring events", () => {
    const records = fromPublishedBuffalo({
      ...published,
      jobs: published.jobs.map((job) => ({ ...job, sourceUrl: null })),
      events: published.events.map((event) => ({
        ...event,
        upcomingDate: null,
        isRecurring: true,
      })),
    });
    expect(records).toHaveLength(0);
  });
  it("does not invent coordinates from a location label", () => {
    expect(
      fromPublishedBuffalo(published).every(
        (record) => record.coordinates === null,
      ),
    ).toBe(true);
  });
  it("reports missing domain connections and partial paging explicitly", async () => {
    const reader = createPublicCorpusReader(
      dependencies({
        listAsks: async () => ({ asks: [], nextCursor: "another-page" }),
      }),
    );
    const result = await reader.read(fixtureTime);
    expect(result.coverage.find((item) => item.kind === "ask")?.status).toBe(
      "partial",
    );
    expect(
      result.coverage.find((item) => item.kind === "procurement")?.status,
    ).toBe("not_connected");
    expect(result.coverage.find((item) => item.kind === "program")?.count).toBe(
      0,
    );
  });
  it("treats an unavailable source as unavailable, not verified empty", async () => {
    const reader = createPublicCorpusReader(
      dependencies({
        listAsks: async () => {
          throw new Error("private backend error");
        },
      }),
    );
    const result = await reader.read(fixtureTime);
    expect(result.coverage.find((item) => item.kind === "ask")?.status).toBe(
      "unavailable",
    );
    expect(JSON.stringify(result)).not.toContain("private backend error");
  });
  it("rechecks owner-controlled asks through the original public capability", async () => {
    const ask = {
      id: "fixture-ask",
      revision: 1,
      title: "CAD prototype",
      text: "Synthetic published ask",
      kind: "need" as const,
      expiresOn: "2026-10-01",
      status: "open" as const,
      resolution: null,
      updatedAt: "2026-09-21T10:00:00.000Z",
      url: "https://fixture.invalid/ask",
      responseUrl: "https://fixture.invalid/ask/respond",
    };
    const getAsk = vi.fn(async () => null);
    const reader = createPublicCorpusReader(
      dependencies({
        listAsks: async () => ({ asks: [ask], nextCursor: null }),
        getAsk,
      }),
    );
    const record = (await reader.read(fixtureTime)).records.find(
      (value) => value.kind === "ask",
    )!;
    expect(record.evidence[0]?.state).toBe("declared");
    expect(record.requiresRevalidation).toBe(true);
    expect(await reader.revalidate(record, fixtureTime)).toBeNull();
    expect(getAsk).toHaveBeenCalledWith(ask.id);
  });
  it("revalidates one domain record without reading either full inventory", async () => {
    const jobs = vi.fn(() => published.jobs);
    const events = vi.fn(() => published.events);
    const getJob = vi.fn(
      (id: string) => published.jobs.find((job) => job.id === id) ?? null,
    );
    const getEvent = vi.fn(
      (id: string) => published.events.find((event) => event.id === id) ?? null,
    );
    const reader = createPublicCorpusReader(
      dependencies({ jobs, events, getJob, getEvent }),
    );
    const records = fromPublishedBuffalo(published);
    const job = records.find((record) => record.kind === "job")!;
    const event = records.find((record) => record.kind === "event")!;
    expect(await reader.revalidate(job, fixtureTime)).toEqual(job);
    expect(getJob).toHaveBeenCalledWith(job.domainId, fixtureTime);
    expect(getEvent).not.toHaveBeenCalled();
    expect(await reader.revalidate(event, fixtureTime)).toEqual(event);
    expect(getEvent).toHaveBeenCalledWith(event.domainId, "2026-09-22");
    expect(jobs).not.toHaveBeenCalled();
    expect(events).not.toHaveBeenCalled();
  });
  it("does not treat a resolved ask as an open opportunity", async () => {
    const reader = createPublicCorpusReader(
      dependencies({
        listAsks: async () => ({
          asks: [
            {
              id: "fixture-resolved",
              revision: 1,
              title: "No longer needs help",
              text: "Synthetic",
              kind: "need",
              expiresOn: "2026-10-01",
              status: "resolved",
              resolution: "Done",
              updatedAt: "2026-09-21T10:00:00.000Z",
              url: "https://fixture.invalid/ask",
              responseUrl: "https://fixture.invalid/ask/respond",
            },
          ],
          nextCursor: null,
        }),
      }),
    );
    expect(
      (await reader.read(fixtureTime)).records.filter(
        (record) => record.kind === "ask",
      ),
    ).toHaveLength(0);
  });
});
