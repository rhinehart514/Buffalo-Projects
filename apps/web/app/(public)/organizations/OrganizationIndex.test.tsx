import {
  fireEvent,
  render as renderInPage,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { NuqsTestingAdapter, type UrlUpdateEvent } from "nuqs/adapters/testing";
import type { ReactElement, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import {
  OrganizationIndex,
  type OrganizationIndexItem,
} from "./OrganizationIndex";

/** The grid keeps its sort in the address, so it renders under nuqs. */
function render(page: ReactElement) {
  return renderInPage(page, { wrapper: NuqsTestingAdapter });
}

const organizations: readonly OrganizationIndexItem[] = [
  {
    name: "Example Studio",
    slug: "example-studio",
    identityState: "contested",
    jobCount: 0,
    eventCount: 0,
    location: null,
    confirmedAt: null,
  },
  {
    name: "Example Workshop",
    aliases: ["Workshop Collective"],
    slug: "example-workshop",
    identityState: "reviewed",
    jobCount: 2,
    eventCount: 1,
    location: "Buffalo, NY, Amherst, NY",
    confirmedAt: "2026-10-23T11:28:19.282Z",
    fresh: false,
    nextEventDate: "2026-12-09",
  },
];

/** The directory's rows, by the Organization each one names. */
function rows(): string[] {
  const table = screen.queryByRole("table", { name: "Organizations" });
  return table
    ? within(table)
        .queryAllByRole("row")
        .map((row) => row.getAttribute("aria-label"))
        .filter((label): label is string => Boolean(label))
    : [];
}

describe("Organization directory", () => {
  it("shows only the columns the projection backs, labelled for what they are", () => {
    render(<OrganizationIndex organizations={organizations} />);
    const headers = within(screen.getByRole("table", { name: "Organizations" }))
      .getAllByRole("columnheader")
      .map((header) => header.textContent);
    expect(headers).toEqual([
      "Organization",
      "Open now",
      "Next event",
      "Last confirmed",
    ]);
    expect(screen.queryByText(/Sector|Claimed|Trend/u)).toBeNull();
  });

  it("puts what is open first and says each figure plainly", () => {
    render(<OrganizationIndex organizations={organizations} />);
    expect(rows()).toEqual(["Example Workshop", "Example Studio"]);
    const workshop = screen.getByRole("row", { name: "Example Workshop" });
    expect(
      within(workshop).getByRole("link", { name: "Example Workshop" }),
    ).toHaveAttribute("href", "/organizations/example-workshop");
    expect(workshop.querySelector('[data-col="open"]')?.textContent).toBe(
      "2 roles · 1 event",
    );
    expect(workshop.querySelector('[data-col="next"]')?.textContent).toBe(
      "Wed, Dec 9",
    );
    // A date under its heading, its source check marked as an earlier one.
    expect(workshop.querySelector('[data-col="confirmed"]')?.textContent).toBe(
      "Oct 23",
    );
    expect(
      within(workshop).getByRole("img", { name: "Last confirmed Oct 23" }),
    ).toBeInTheDocument();
    const studio = screen.getByRole("row", { name: "Example Studio" });
    expect(studio).toHaveTextContent("Identity under review");
    // Nothing open is said once, not as a column of zeros.
    expect(studio.querySelector('[data-col="open"]')?.textContent).toBe(
      "Nothing open",
    );
    // Never read: blank, not a made-up date.
    expect(studio.querySelector('[data-col="confirmed"]')?.textContent).toBe(
      "",
    );
  });

  it("recovers from a search with no results without losing the directory", () => {
    render(<OrganizationIndex organizations={organizations} />);
    const search = screen.getByRole("searchbox", {
      name: "Find an organization",
    });
    fireEvent.change(search, { target: { value: "No such organization" } });
    expect(
      screen.getByRole("heading", {
        name: "No organization called “No such organization” yet",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: "Or see everything coming up in Buffalo",
      }),
    ).toHaveAttribute("href", "/events");
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(search).toHaveValue("");
    expect(rows()).toHaveLength(2);
    fireEvent.change(search, { target: { value: "  WORKSHOP " } });
    expect(rows()).toEqual(["Example Workshop"]);
  });

  it("combines activity and place filters and can clear both", () => {
    render(<OrganizationIndex organizations={organizations} />);
    const hiring = screen.getByRole("link", { name: "Hiring 1" });
    expect(hiring).toHaveAttribute("href", "/organizations?show=hiring");
    fireEvent.click(hiring);
    expect(screen.getByRole("link", { name: "Hiring 1" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(rows()).toEqual(["Example Workshop"]);
    const search = screen.getByRole("searchbox", {
      name: "Find an organization",
    });
    fireEvent.change(search, { target: { value: "Amherst" } });
    expect(rows()).toEqual(["Example Workshop"]);
    fireEvent.change(search, { target: { value: "Studio" } });
    expect(
      screen.getByRole("heading", {
        name: "No organization called “Studio” yet",
      }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(rows()).toHaveLength(2);
    expect(screen.getByRole("link", { name: "All 2" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("finds an existing alias and carries an unmatched name into an addition request", () => {
    render(<OrganizationIndex organizations={organizations} />);
    const search = screen.getByRole("searchbox", {
      name: "Find an organization",
    });
    fireEvent.change(search, { target: { value: "Workshop Collective" } });
    expect(rows()).toEqual(["Example Workshop"]);
    fireEvent.change(search, { target: { value: "New & Local" } });
    expect(
      screen.getByRole("link", { name: "Register “New & Local”" }),
    ).toHaveAttribute("href", "/organizations/add?name=New%20%26%20Local");
  });

  it("offers to register what isn't listed right under the list", () => {
    render(<OrganizationIndex organizations={organizations} />);
    expect(
      screen.getByRole("link", { name: "Register an organization" }),
    ).toHaveAttribute("href", "/organizations/add");
  });

  it("shows each organization's logo beside its name, else its letters", () => {
    render(
      <OrganizationIndex
        organizations={[
          { ...organizations[1]!, mark: "/jobs/brands/tapecon-mark.png" },
          { ...organizations[0]!, jobCount: 1 },
        ]}
      />,
    );
    const workshop = screen.getByRole("row", { name: "Example Workshop" });
    expect(
      within(workshop).getByRole("img", { name: "Example Workshop" }),
    ).toHaveAttribute("src", "/jobs/brands/tapecon-mark.png");
    const studio = screen.getByRole("row", { name: "Example Studio" });
    expect(within(studio).queryByRole("img")).toBeNull();
    expect(studio.querySelector('[data-slot="mark"]')).toHaveTextContent("ES");
  });

  it("says so when there are no Organizations at all", () => {
    render(<OrganizationIndex organizations={[]} />);
    expect(
      screen.getByRole("heading", { name: "No organizations here yet" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("keeps the search in the address, so a found list can be shared", async () => {
    const onUrlUpdate = vi.fn<(event: UrlUpdateEvent) => void>();
    renderInPage(<OrganizationIndex organizations={organizations} />, {
      wrapper: ({ children }: { children: ReactNode }) => (
        <NuqsTestingAdapter
          searchParams="?q=amherst&show=hiring"
          onUrlUpdate={onUrlUpdate}
        >
          {children}
        </NuqsTestingAdapter>
      ),
    });
    const search = screen.getByRole("searchbox", {
      name: "Find an organization",
    });
    expect(search).toHaveValue("amherst");
    expect(rows()).toEqual(["Example Workshop"]);
    // Every chip carries the search along.
    expect(screen.getByRole("link", { name: "All 1" })).toHaveAttribute(
      "href",
      "/organizations?q=amherst",
    );
    fireEvent.change(search, { target: { value: "studio" } });
    await waitFor(() =>
      expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get("q")).toBe(
        "studio",
      ),
    );
    fireEvent.change(search, { target: { value: "" } });
    await waitFor(() =>
      expect(onUrlUpdate.mock.lastCall?.[0].searchParams.has("q")).toBe(false),
    );
  });

  it("drops the confirmed column when every row says the same day", () => {
    render(
      <OrganizationIndex
        organizations={[
          organizations[1]!,
          {
            ...organizations[0]!,
            confirmedAt: "2026-10-23T09:00:00.000Z",
          },
        ]}
      />,
    );
    const headers = within(screen.getByRole("table", { name: "Organizations" }))
      .getAllByRole("columnheader")
      .map((header) => header.textContent);
    expect(headers).toEqual(["Organization", "Open now", "Next event"]);
  });
});
