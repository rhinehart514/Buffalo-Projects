import "@/test/pinJobsSnapshotClock";

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import LocationJobsPage, {
  generateMetadata as locationMetadata,
} from "../location/[location]/page";
import PartTimeTownJobsPage, {
  generateMetadata as partTimeTownMetadata,
} from "../part-time/[town]/page";
import PartTimeJobsPage from "../part-time/page";

import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { listPartTimeTowns } from "@/queries/jobFacets";

const town = listPartTimeTowns(getBuffaloNowProjection()).find(
  (entry) => entry.indexable,
)!;

describe("part-time and town job pages", () => {
  it("renders a part-time town page that links up to its town", async () => {
    render(
      await PartTimeTownJobsPage({
        params: Promise.resolve({ town: town.slug }),
      }),
    );
    expect(
      screen.getByRole("heading", { level: 1, name: /^Part-time jobs in / }),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: `All jobs in ${town.label}` }),
    ).toHaveProperty(
      "href",
      expect.stringContaining(`/jobs/location/${town.slug}`),
    );
    const metadata = await partTimeTownMetadata({
      params: Promise.resolve({ town: town.slug }),
    });
    expect(metadata.robots).toEqual({ index: true, follow: true });
    expect(metadata.alternates?.canonical).toBe(
      `https://buffaloprojects.com/jobs/part-time/${town.slug}`,
    );
  });

  it("links the town page down to its part-time page and to every other town", async () => {
    render(
      await LocationJobsPage({
        params: Promise.resolve({ location: town.slug }),
      }),
    );
    const hiring = screen.getByRole("navigation", {
      name: `Hiring in ${town.label}`,
    });
    expect(
      within(hiring).getByRole("link", {
        name: new RegExp(`^Part-time jobs in ${town.label}`, "u"),
      }),
    ).toHaveProperty(
      "href",
      expect.stringContaining(`/jobs/part-time/${town.slug}`),
    );
    const others = screen.getByRole("navigation", {
      name: "Jobs in other towns",
    });
    expect(within(others).getAllByRole("link").length).toBeGreaterThan(8);
    const metadata = await locationMetadata({
      params: Promise.resolve({ location: town.slug }),
    });
    expect(metadata.title).toMatchObject({
      absolute: expect.stringMatching(
        new RegExp(`^Jobs in ${town.label}`, "u"),
      ),
    });
  });

  it("renders the Buffalo-wide part-time page with its answers", () => {
    render(PartTimeJobsPage());
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Part-time jobs in Buffalo and Western New York",
      }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Who is hiring part-time in Buffalo and Western New York?",
      ),
    ).toBeTruthy();
  });
});
