import { describe, expect, it } from "vitest";

import { deadLetters, frameOutcomes, frameReport } from "./employerFrame";

import type { FrameCheck } from "@/jobs/frame/check";
import { linkEmployers } from "@/jobs/frame/link";
import type { Listing } from "@/jobs/frame/listing";

const line = (name: string, more: Partial<Listing> = {}): Listing => ({
  list: "map",
  name,
  city: "Buffalo",
  zip: "14202",
  ...more,
});
const READ = "https://alderwicktool.example/";
const UNREAD = "https://brambletonfarms.example/";
const QUIET = "https://carrowmoreinn.example/";

const visit = (
  site: string,
  check: Partial<FrameCheck["check"]>,
): [string, FrameCheck] => [
  site,
  {
    id: site,
    site,
    check: {
      name: site,
      city: "Buffalo",
      businessCode: null,
      checkedAt: "2026-12-25T10:00:00.000Z",
      website: { url: site, how: "proposed" },
      careersUrl: null,
      system: null,
      boards: [],
      status: "no-careers-page",
      registeredAs: null,
      candidate: null,
      openings: [],
      notes: [],
      ...check,
    },
  },
];

describe("the employer list, counted", () => {
  const outcomes = frameOutcomes(
    linkEmployers([
      line("Alderwick Tool", { site: READ, kind: "manufacturer" }),
      line("Brambleton Farms", { site: UNREAD, kind: "food_and_drink" }),
      line("Carrowmore Inn", { site: QUIET, kind: "lodging", zip: "14301" }),
      line("Dunmarrow Plumbing", { kind: "home_service" }),
    ]),
    new Map([
      visit(UNREAD, {
        status: "no-adapter",
        system: "paycom",
        careersUrl: `${UNREAD}jobs`,
      }),
      visit(QUIET, {}),
    ]),
    {
      has: () => false,
      byBoard: () => null,
      bySite: (url) => (url === READ ? "alderwick" : null),
      byName: () => null,
      byCandidate: () => null,
    },
    new Map(),
  );
  const report = frameReport(outcomes, "2026-12-25T10:00:00.000Z");

  it("counts a source seen on a visit only while it is registered", () => {
    const seen = (has: boolean) =>
      frameOutcomes(
        linkEmployers([line("Brambleton Farms", { site: UNREAD })]),
        new Map([
          visit(UNREAD, {
            status: "already-registered",
            registeredAs: "brambleton",
          }),
        ]),
        {
          has: () => has,
          byBoard: () => null,
          bySite: () => null,
          byName: () => null,
          byCandidate: () => null,
        },
        new Map(),
      )[0];
    expect(seen(true)?.source).toBe("brambleton");
    expect(seen(false)).toMatchObject({
      source: null,
      reason: "not-registered",
    });
  });

  it("gives every unread employer one reason", () => {
    expect(report.total).toEqual({
      employers: 4,
      withWebsite: 3,
      postOnline: 2,
      read: 1,
    });
    expect(
      report.unread.reduce((sum, { employers }) => sum + employers, 0),
    ).toBe(3);
    expect(report.unread.map(({ reason }) => reason).sort()).toEqual([
      "never-posts",
      "no-website",
      "vendor-forbids",
    ]);
  });

  it("counts by county and by industry", () => {
    expect(
      report.counties.find(({ county }) => county === "Niagara"),
    ).toMatchObject({ employers: 1, postOnline: 0, read: 0 });
    expect(
      report.industries.find(({ id }) => id === "manufacturing"),
    ).toMatchObject({ employers: 1, postOnline: 1, read: 1 });
  });

  it("queues only employers that post jobs, with where and why", () => {
    expect(deadLetters(outcomes)).toEqual([
      {
        employer: "Brambleton Farms",
        counties: ["Erie"],
        website: UNREAD,
        careersUrl: `${UNREAD}jobs`,
        system: "paycom",
        reason: "vendor-forbids",
        detail: null,
        checkedOn: "2026-12-25",
      },
    ]);
  });
});
