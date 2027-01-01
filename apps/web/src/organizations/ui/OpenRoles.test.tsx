import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { OpenRole, OpenRolesRead } from "../openRolesRead";

import { OpenRoles, placeLabel } from "./OpenRoles";

const role = (id: string, over: Partial<OpenRole> = {}): OpenRole => ({
  id,
  key: id,
  title: `Role ${id}`,
  href: `/jobs/${id}`,
  jobId: id,
  place: "Buffalo, NY",
  days: 10,
  floor: false,
  returns: 0,
  pay: null,
  postedAt: null,
  applyHref: `/go/job/${id}`,
  said: null,
  ...over,
});

const read = (
  roles: OpenRole[],
  over: Partial<OpenRolesRead> = {},
): OpenRolesRead => ({
  organizationName: "Moog",
  organizationSlug: "moog",
  asOf: "2026-11-10T12:00:00.000Z",
  historyStart: "2026-08-10T12:00:00.000Z",
  closedMedian: { days: 16, postings: 184 },
  roles,
  ...over,
});

const roles = [
  role("a", {
    title: "Controls Engineer",
    days: 0,
    pay: "$80,000–$120,000 a year",
  }),
  role("b", {
    title: "Cook",
    days: 20,
    returns: 2,
    said: "Moog said Nov 8: filled.",
  }),
  role("c", { title: "Welder", days: 90, floor: true }),
  role("d", { title: "Machinist", days: 40, postedAt: "2026-10-01" }),
  role("e", { title: "Planner", days: 60 }),
];

describe("the open roles", () => {
  it("leads with the numbers, lists every role as a link, and keeps the employer's page one click away", () => {
    render(<OpenRoles read={read(roles)} moreHref="/jobs/employer/moog" />);
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: /^5 open roles: 1 up since before/u,
      }),
    ).toBeInTheDocument();
    const list = screen.getByRole("list");
    expect(
      within(list)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/jobs/d", "/jobs/a", "/jobs/b", "/jobs/e", "/jobs/c"]);
    expect(
      within(list).getByText("Moog said Nov 8: filled."),
    ).toBeInTheDocument();
    // A row writes pay and date the way a /jobs row does.
    expect(within(list).getByText("$80–120K/yr")).toBeInTheDocument();
    expect(within(list).getByText("Oct 1")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Pay and locations for jobs at Moog/u }),
    ).toHaveAttribute("href", "/jobs/employer/moog");
  });

  it("opens the role in a sheet with pay, days up, the apply link and the ask", () => {
    render(<OpenRoles read={read(roles)} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: /Controls Engineer/u }));
    const sheet = screen.getByRole("dialog", { name: "Controls Engineer" });
    expect(
      within(sheet).getByText("$80,000–$120,000 a year"),
    ).toBeInTheDocument();
    expect(within(sheet).getByText("Up today")).toBeInTheDocument();
    expect(
      within(sheet).getByRole("link", { name: "Apply on Moog’s site" }),
    ).toHaveAttribute("href", "/go/job/a");
    expect(
      within(sheet).getByRole("button", { name: "Ask if it’s still open" }),
    ).toBeInTheDocument();
  });

  it("says how many times the title came back, and the employer's dated word, and no pay it was not given", () => {
    render(<OpenRoles read={read(roles)} />);
    fireEvent.click(screen.getByRole("link", { name: /Cook/u }));
    const sheet = screen.getByRole("dialog", { name: "Cook" });
    expect(
      within(sheet).getByText("Came back after closing 2 times"),
    ).toBeInTheDocument();
    expect(
      within(sheet).getByText("Moog said Nov 8: filled."),
    ).toBeInTheDocument();
    expect(within(sheet).getByText("Up 20 days")).toBeInTheDocument();
    expect(sheet).not.toHaveTextContent("$");
  });

  it("dates a role up since before reading began, and closes on Escape", () => {
    render(<OpenRoles read={read(roles)} />);
    fireEvent.click(screen.getByRole("link", { name: /Welder/u }));
    expect(screen.getByText("Up since before Aug 10")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("leaves a new-tab click to reach the posting", () => {
    render(<OpenRoles read={read(roles)} />);
    // The browser would open a new tab here; jsdom cannot navigate.
    document.addEventListener("click", (event) => event.preventDefault(), {
      once: true,
    });
    const clicked = fireEvent.click(
      screen.getByRole("link", { name: /Welder/u }),
      {
        metaKey: true,
      },
    );
    expect(clicked).toBe(false);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows thirty rows and then the rest", () => {
    const many = Array.from({ length: 45 }, (_, i) =>
      role(`r${i}`, { days: i + 1 }),
    );
    render(<OpenRoles read={read(many)} />);
    expect(screen.getAllByRole("link")).toHaveLength(30);
    fireEvent.click(screen.getByRole("button", { name: "Show 15 more" }));
    expect(screen.getAllByRole("link")).toHaveLength(45);
  });
});

describe("placeLabel", () => {
  it("drops the country every Buffalo listing repeats, and nothing else", () => {
    expect(placeLabel("Buffalo, NY, USA; Chicago, IL, USA")).toBe(
      "Buffalo, NY; Chicago, IL",
    );
    expect(placeLabel("Depew, NY, US, 14043")).toBe("Depew, NY");
    expect(placeLabel("Buffalo, NY")).toBe("Buffalo, NY");
    expect(placeLabel("USA Niagara Development, Buffalo, NY")).toBe(
      "USA Niagara Development, Buffalo, NY",
    );
  });
});
