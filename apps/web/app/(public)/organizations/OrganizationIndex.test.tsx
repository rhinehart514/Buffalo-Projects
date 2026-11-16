import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  eventDay,
  OrganizationIndex,
  rowWords,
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
    nextEvent: { name: "Open shop night", date: "2026-11-19" },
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

/** The directory's rows, not the links around them. */
function rows() {
  return screen
    .queryAllByRole("link")
    .filter((link) =>
      /^\/organizations\/(?!add\b)[^/?]+$/u.test(
        link.getAttribute("href") ?? "",
      ),
    );
}

describe("Organization directory", () => {
  it("shows published activity and retains identity uncertainty where it matters", () => {
    render(<OrganizationIndex organizations={organizations} />);
    expect(
      screen.getByRole("link", {
        name: /Example Workshop.*Next: Open shop night.*Thu, Nov 19 · 2 open roles/,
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
      screen.getByRole("heading", {
        name: "No organization called “No such organization” yet",
      }),
    ).toBeInTheDocument();
    // The empty result still leads somewhere real.
    expect(
      screen.getByRole("link", {
        name: "Or see everything coming up in Buffalo",
      }),
    ).toHaveAttribute("href", "/events");
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(search).toHaveValue("");
    expect(rows()).toHaveLength(2);
    fireEvent.change(search, { target: { value: "  WORKSHOP " } });
    expect(rows()).toHaveLength(1);
  });
  it("combines activity and location filters and can clear both", () => {
    render(<OrganizationIndex organizations={organizations} />);
    fireEvent.click(screen.getByRole("button", { name: "Hiring" }));
    expect(screen.getByRole("button", { name: "Hiring" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(rows()).toHaveLength(1);
    const search = screen.getByRole("searchbox", {
      name: "Find an organization",
    });
    fireEvent.change(search, { target: { value: "Buffalo" } });
    expect(rows()).toHaveLength(1);
    fireEvent.change(search, { target: { value: "Studio" } });
    expect(
      screen.getByRole("heading", {
        name: "No organization called “Studio” yet",
      }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(rows()).toHaveLength(2);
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
      screen.getByRole("link", { name: "Register “New & Local”" }),
    ).toHaveAttribute("href", "/organizations/add?name=New%20%26%20Local");
  });

  it("offers to register what isn't listed right under the list", () => {
    render(<OrganizationIndex organizations={organizations} />);
    expect(
      screen.getByRole("link", { name: "Register an organization" }),
    ).toHaveAttribute("href", "/organizations/add");
  });

  it("leads a row with the next real thing and says each count once", () => {
    const base = organizations[1]!;
    expect(rowWords(base)).toEqual({
      lead: "Nothing open right now",
      open: false,
      more: null,
    });
    expect(rowWords({ ...base, managed: true }).more).toBe("Kept by its team");
    expect(rowWords({ ...base, jobCount: 1, firstRole: "Line cook" })).toEqual({
      lead: "Hiring: Line cook",
      open: true,
      more: null,
    });
    expect(
      rowWords({ ...base, jobCount: 12, firstRole: "Line cook" }).more,
    ).toBe("12 open roles");
    expect(
      rowWords({
        ...base,
        jobCount: 3,
        eventCount: 4,
        nextEvent: { name: "Bulls Launch", date: "2026-11-19" },
      }),
    ).toEqual({
      lead: "Next: Bulls Launch",
      open: true,
      more: "Thu, Nov 19 · 4 upcoming events · 3 open roles",
    });
    expect(
      rowWords({
        ...base,
        eventCount: 1,
        nextEvent: { name: "Bulls Launch", date: "2026-11-19" },
      }).more,
    ).toBe("Thu, Nov 19");
    expect(eventDay("soon")).toBeNull();
  });

  it("shows a real picture when there is one, and the letters otherwise", () => {
    const { container } = render(
      <OrganizationIndex
        organizations={[
          {
            ...organizations[0]!,
            picture: { src: "/events/x.jpg", alt: "Open shop", kind: "photo" },
          },
          organizations[1]!,
        ]}
      />,
    );
    expect(container.querySelector('img[src="/events/x.jpg"]')).not.toBeNull();
    expect(screen.getByText("ES")).toBeInTheDocument();
  });
});
