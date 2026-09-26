import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { NewThisWeekView } from "./NewThisWeekView";

import { selectNewThisWeek } from "@/changes/newThisWeek";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";

describe("NewThisWeekView", () => {
  it("renders both lists with links to the existing detail pages", () => {
    const projection = getBuffaloNowProjection(
      PUBLISHED_JOBS_SNAPSHOT.generatedAt.slice(0, 10),
      PUBLISHED_JOBS_SNAPSHOT.generatedAt,
    );
    const job = projection.data.jobs[0];
    const event = projection.data.events.find((item) => item.upcomingDate);
    if (!job || !event) {
      throw new Error("expected a published job and an upcoming event");
    }
    const firstSeen = {
      firstSeenAt: "2026-09-24T12:00:00.000Z",
      removedAt: null,
    };
    render(
      <NewThisWeekView
        title="New this week"
        update={selectNewThisWeek(projection, {
          updatedAt: "2026-09-25T12:00:00.000Z",
          jobs: { [job.id]: firstSeen },
          events: { [event.id]: firstSeen },
        })}
      />,
    );
    expect(
      screen.getByRole("heading", { name: "1 new upcoming event" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "1 new job" }),
    ).toBeInTheDocument();
    // Accessible names collapse whitespace; published titles sometimes don't.
    const accessible = (text: string) => text.replace(/\s+/gu, " ").trim();
    expect(
      screen.getByRole("link", { name: accessible(job.title) }),
    ).toHaveAttribute("href", job.detailPath);
    expect(
      screen.getByRole("link", { name: accessible(event.name) }),
    ).toHaveAttribute("href", event.detailPath);
  });

  it("says so when nothing is new", () => {
    render(
      <NewThisWeekView
        title="New this week"
        update={{
          asOf: "2026-09-25T12:00:00.000Z",
          since: "2026-09-18T12:00:00.000Z",
          jobs: [],
          events: [],
        }}
      />,
    );
    expect(screen.getByText("No new jobs this week.")).toBeInTheDocument();
    expect(screen.getByText("No new events this week.")).toBeInTheDocument();
  });
});
