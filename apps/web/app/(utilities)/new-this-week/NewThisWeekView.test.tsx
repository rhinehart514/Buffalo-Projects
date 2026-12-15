import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { NewThisWeekView } from "./NewThisWeekView";

import {
  NEW_THIS_WEEK_LIMITS,
  selectNewThisWeek,
  type NewThisWeek,
} from "@/queries/newThisWeek";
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
          jobs: {
            // The source was read before this week.
            [`${job.sourceId}:earlier`]: {
              firstSeenAt: "2026-08-01T12:00:00.000Z",
              removedAt: null,
            },
            [job.id]: firstSeen,
          },
          events: { [event.id]: firstSeen },
        })}
      />,
    );
    expect(
      screen.getByRole("heading", { name: "1 new upcoming event" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "1 new opening" }),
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

  it("stays light when a bad refresh marks every job as new", () => {
    const projection = getBuffaloNowProjection(
      PUBLISHED_JOBS_SNAPSHOT.generatedAt.slice(0, 10),
      PUBLISHED_JOBS_SNAPSHOT.generatedAt,
    );
    const [job] = projection.data.jobs;
    const event = projection.data.events.find((item) => item.upcomingDate);
    if (!job || !event) {
      throw new Error("expected a published job and an upcoming event");
    }
    const firstSeenAt = "2026-09-24T12:00:00.000Z";
    const update: NewThisWeek = {
      asOf: "2026-09-25T12:00:00.000Z",
      since: "2026-09-18T12:00:00.000Z",
      jobs: Array.from({ length: 3000 }, (_, index) => ({
        ...job,
        id: `${job.id}-${index}`,
        firstSeenAt,
      })),
      events: Array.from({ length: 2000 }, (_, index) => ({
        ...event,
        id: `${event.id}-${index}`,
        firstSeenAt,
      })),
      addedEmployers: Array.from({ length: 500 }, (_, index) => ({
        employer: `Employer ${index}`,
        employerPath: `/jobs/employer/employer-${index}`,
        openings: 3,
        firstSeenAt,
      })),
    };
    const html = renderToStaticMarkup(
      <NewThisWeekView title="New this week" update={update} />,
    );
    // The page ships this markup and its RSC payload, about twice it; the
    // whole page stays under ~400 KB.
    expect(html.length).toBeLessThan(170_000);
    render(<NewThisWeekView title="New this week" update={update} />);
    expect(
      screen.getByRole("heading", { name: "3,000 new openings" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        `Showing the ${NEW_THIS_WEEK_LIMITS.jobs} most relevant to builders.`,
        { exact: false },
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "500 employers added" }),
    ).toBeInTheDocument();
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
    expect(screen.getByText("No new openings this week.")).toBeInTheDocument();
    expect(screen.getByText("No new events this week.")).toBeInTheDocument();
  });
});
