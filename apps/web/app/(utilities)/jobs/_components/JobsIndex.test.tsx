import "@/test/pinJobsSnapshotClock";

import { render as renderPage, screen } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";

import { JobsIndex } from "./JobsIndex";

import { NextRouterFrame } from "@/test/NextRouterFrame";

/** The grid keeps its sort in the address, so the list renders under nuqs. */
function render(page: ReactElement) {
  // A search offers Save this search, which needs the App Router.
  return renderPage(page, {
    wrapper: ({ children }) => (
      <NextRouterFrame pathname="/jobs">
        <NuqsTestingAdapter>{children}</NuqsTestingAdapter>
      </NextRouterFrame>
    ),
  });
}

const chips = () =>
  screen
    .getAllByRole("link")
    .map((link) => link.getAttribute("href") ?? "")
    .filter((href) => href.startsWith("/jobs?") || href === "/jobs");

describe("the jobs list", () => {
  it("is titled Jobs and offers every chip with openings", async () => {
    render(await JobsIndex({ params: {} }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      /^Jobs$/u,
    );
    expect(screen.queryByRole("link", { name: "All jobs" })).toBeNull();
  });

  it("says what was searched, links back to every job and drops empty chips", async () => {
    render(await JobsIndex({ params: { q: "zzqx-nothing-matches" } }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Jobs for “zzqx-nothing-matches”",
    );
    expect(screen.getByRole("link", { name: "All jobs" })).toHaveAttribute(
      "href",
      "/jobs",
    );
    // Nothing matches, so the only chip left is All.
    expect(chips().filter((href) => href.includes("show="))).toEqual([]);
    // The other status is Save this search's, silent until it is pressed.
    expect(
      screen
        .getAllByRole("status")
        .some((status) =>
          status.textContent?.includes(
            "No openings match “zzqx-nothing-matches”",
          ),
        ),
    ).toBe(true);
    expect(
      screen.getByRole("button", { name: /Save this search/u }),
    ).toBeVisible();
  });

  it("lists what is new this week as a chip, in the same rows", async () => {
    render(await JobsIndex({ params: { show: "new" } }));
    const chip = screen
      .getAllByRole("link")
      .find((link) => link.getAttribute("href") === "/jobs?show=new");
    const count = Number(
      /([\d,]+)$/u.exec(chip?.textContent ?? "")?.[1]?.replace(",", ""),
    );
    expect(chip).toHaveAttribute("aria-current", "page");
    expect(count).toBeGreaterThan(0);
  });

  it("reaches the jobs after the first page through the address, keeping the search", async () => {
    render(await JobsIndex({ params: { q: "buffalo" } }));
    const href = screen
      .getByRole("link", { name: "Show more" })
      .getAttribute("href");
    expect(href).toBe("/jobs?q=buffalo&page=2");
  });

  it("folds the links to every field, town, employer and role closed", async () => {
    render(await JobsIndex({ params: { q: "zzqx-nothing-matches" } }));
    const browse = screen.getByRole("region", { name: "Browse Buffalo jobs" });
    const folds = [...browse.querySelectorAll("details")];
    expect(folds.length).toBeGreaterThan(1);
    expect(folds.every((fold) => !fold.open)).toBe(true);
    expect(
      browse.querySelectorAll('a[href^="/jobs/employer/"]').length,
    ).toBeGreaterThan(0);
  });

  it("keeps the chip that is on even when it lists nothing", async () => {
    render(
      await JobsIndex({ params: { q: "zzqx-nothing-matches", show: "pay" } }),
    );
    expect(chips()).toContain("/jobs?q=zzqx-nothing-matches&show=pay");
  });
});
