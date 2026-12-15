import { render as renderPage, screen } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import type { ReactElement } from "react";
import { beforeAll, describe, expect, it } from "vitest";

import { JobsIndex } from "./JobsIndex";

import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import { NextRouterFrame } from "@/test/NextRouterFrame";

// The organization record is read once and kept; a no-op read keeps the
// test off the network.
beforeAll(() => ensureOrganizationRecord(0, async () => undefined));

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
      "Jobs matching “zzqx-nothing-matches”",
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

  it("keeps the chip that is on even when it lists nothing", async () => {
    render(
      await JobsIndex({ params: { q: "zzqx-nothing-matches", show: "pay" } }),
    );
    expect(chips()).toContain("/jobs?q=zzqx-nothing-matches&show=pay");
  });
});
