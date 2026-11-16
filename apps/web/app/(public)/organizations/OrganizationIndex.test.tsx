import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  activityWords,
  nextEventWords,
  OrganizationIndex,
  type OrganizationIndexItem,
} from "./OrganizationIndex";

const organizations: readonly OrganizationIndexItem[] = [
  {
    name: "Example Workshop",
    aliases: ["Workshop Collective"],
    slug: "example-workshop",
    identityState: "reviewed",
    jobCount: 2,
    eventCount: 1,
    location: "Buffalo",
  },
  {
    name: "Example Studio",
    slug: "example-studio",
    identityState: "contested",
    jobCount: 0,
    eventCount: 0,
    location: null,
  },
];

describe("Organization directory", () => {
  it("shows published activity and retains identity uncertainty where it matters", () => {
    render(<OrganizationIndex organizations={organizations} />);
    expect(
      screen.getByRole("link", {
        name: /Example Workshop.*2 open roles, 1 upcoming event/,
      }),
    ).toHaveAttribute("href", "/organizations/example-workshop");
    expect(
      screen.getByRole("link", {
        name: /Example Studio.*Identity under review/,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Reviewed identity")).not.toBeInTheDocument();
    expect(screen.getByText("Nothing open right now")).toBeVisible();
  });

  it("recovers from a search with no results without losing the directory", () => {
    render(<OrganizationIndex organizations={organizations} />);
    const search = screen.getByRole("searchbox", {
      name: "Find an organization",
    });
    fireEvent.change(search, { target: { value: "No such organization" } });
    expect(
      screen.getByRole("heading", { name: "No organizations found" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(search).toHaveValue("");
    expect(screen.getAllByRole("link")).toHaveLength(2);
    fireEvent.change(search, { target: { value: "  WORKSHOP " } });
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });
  it("combines activity and location filters and can clear both", () => {
    render(<OrganizationIndex organizations={organizations} />);
    fireEvent.click(screen.getByRole("button", { name: "Hiring" }));
    expect(screen.getByRole("button", { name: "Hiring" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getAllByRole("link")).toHaveLength(1);
    const search = screen.getByRole("searchbox", {
      name: "Find an organization",
    });
    fireEvent.change(search, { target: { value: "Buffalo" } });
    expect(screen.getAllByRole("link")).toHaveLength(1);
    fireEvent.change(search, { target: { value: "Studio" } });
    expect(
      screen.getByRole("heading", { name: "No organizations found" }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getAllByRole("link")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
  it("finds an existing alias and carries an unmatched name into an addition request", () => {
    render(<OrganizationIndex organizations={organizations} />);
    const search = screen.getByRole("searchbox", {
      name: "Find an organization",
    });
    fireEvent.change(search, { target: { value: "Workshop Collective" } });
    expect(
      screen.getByRole("link", { name: /Example Workshop/ }),
    ).toHaveAttribute("href", "/organizations/example-workshop");
    fireEvent.change(search, { target: { value: "New & Local" } });
    expect(
      screen.getByRole("link", { name: "Register an organization" }),
    ).toHaveAttribute("href", "/organizations/add?name=New%20%26%20Local");
  });

  it("says what an organization has open in words, and the next event day", () => {
    const base = organizations[1]!;
    expect(activityWords({ ...base, jobCount: 1 })).toBe("1 open role");
    expect(activityWords({ ...base, jobCount: 3, eventCount: 4 })).toBe(
      "3 open roles, 4 upcoming events",
    );
    expect(nextEventWords("2026-11-18")).toBe("Next event Nov 18");
    expect(nextEventWords(null)).toBeNull();
    expect(nextEventWords("soon")).toBeNull();
  });
  it("shows the website, next event and a team-kept page on the row", () => {
    render(
      <OrganizationIndex
        organizations={[
          {
            ...organizations[0]!,
            website: "workshop.example.org",
            nextEventDate: "2026-11-18",
            managed: true,
          },
        ]}
      />,
    );
    expect(
      screen.getByRole("link", {
        name: /Buffalo · workshop\.example\.org.*Next event Nov 18.*Managed by its team/,
      }),
    ).toBeInTheDocument();
  });
});
