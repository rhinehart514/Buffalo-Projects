import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PageReads } from "./PageReads";

const NOW = Date.parse("2026-10-31T16:00:00.000Z");
const iso = (days: number) => new Date(NOW - days * 86_400_000).toISOString();

describe("PageReads", () => {
  it("says nothing while the page is private", () => {
    const { container } = render(
      <PageReads
        privacy="private"
        projects={[
          { id: "a", title: "A", privacy: "public", lastActiveAt: iso(90) },
        ]}
        nowMs={NOW}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("tells the owner how a visitor reads the page and names what went quiet", () => {
    render(
      <PageReads
        privacy="public"
        projects={[
          {
            id: "puck",
            title: "PuckTracker",
            privacy: "public",
            lastActiveAt: iso(120),
          },
          {
            id: "side",
            title: "Side thing",
            privacy: "public",
            lastActiveAt: iso(50),
          },
        ]}
        nowMs={NOW}
      />,
    );
    expect(
      screen.getByText(/last updated 7 weeks ago, Sep 11\./),
    ).toBeInTheDocument();
    expect(screen.getByText(/PuckTracker/)).toHaveTextContent("PuckTracker");
    const [first] = screen.getAllByRole("link", { name: /Log an update/ });
    expect(first).toHaveAttribute("href", "/app/puck");
  });

  it("warns that old pages are marked as possibly out of date", () => {
    render(
      <PageReads
        privacy="link"
        projects={[
          { id: "a", title: "A", privacy: "link", lastActiveAt: iso(200) },
        ]}
        nowMs={NOW}
      />,
    );
    expect(
      screen.getByText(/Visitors are told it may be out of date\./),
    ).toBeInTheDocument();
  });

  it("reports a current page without inventing chores", () => {
    render(
      <PageReads
        privacy="public"
        projects={[
          { id: "a", title: "A", privacy: "public", lastActiveAt: iso(3) },
        ]}
        nowMs={NOW}
      />,
    );
    expect(screen.getByText("Nothing needs attention.")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Log an update/ }),
    ).not.toBeInTheDocument();
  });

  it("says so when no project is public", () => {
    render(<PageReads privacy="public" projects={[]} nowMs={NOW} />);
    expect(screen.getByText(/No project is public yet/)).toBeInTheDocument();
  });
});
