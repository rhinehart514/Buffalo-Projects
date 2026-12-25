import "@/test/pinJobsSnapshotClock";

import { describe, expect, it } from "vitest";

import { countLabel, publicCounts } from "./publicCounts";

import { buildEventWeek } from "@/events/week";
import { homeQuestions } from "@/map/mapQuestions";
import { pinClockToJobsSnapshot } from "@/test/jobsSnapshotClock";
import { todayIso } from "@/time/buffaloDate";
import { bundledEvents, bundledProjection } from "@/test/publishedReads";

pinClockToJobsSnapshot();

describe("publicCounts", () => {
  const today = todayIso();
  const events = bundledEvents(today);
  const projection = bundledProjection(today);
  const counts = publicCounts(projection, events, today);

  it("labels every count with its window", () => {
    expect(counts.jobs.window).toBe("open");
    expect(counts.eventsThisWeek.window).toBe("this week");
    expect(counts.eventsUpcoming.window).toBe("upcoming");
    expect(countLabel({ count: 1680, window: "upcoming" })).toBe(
      "1,680 upcoming",
    );
  });

  it("counts the week /events shows and the upcoming the answers give", () => {
    expect(counts.eventsThisWeek.count).toBe(
      buildEventWeek(events, today, () => null).count,
    );
    expect(counts.jobs.count).toBe(projection.data.jobs.length);
    const [what] = homeQuestions(projection);
    expect(what?.answer).toContain(
      `${counts.eventsUpcoming.count.toLocaleString("en-US")} upcoming event`,
    );
    expect(what?.answer).toContain(
      `${counts.jobs.count.toLocaleString("en-US")} current job opening`,
    );
  });
});
