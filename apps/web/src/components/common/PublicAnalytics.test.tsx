import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { OutboundLink } from "./OutboundLink";
import { outboundDestination } from "./PublicAnalytics";

const PAGE = "https://buffaloprojects.com/jobs/geico-claims";

function anchor(element: HTMLElement): HTMLAnchorElement {
  if (!(element instanceof HTMLAnchorElement)) {
    throw new Error("Expected an anchor");
  }
  return element;
}

describe("outbound click tracking", () => {
  it("records the listing's real host for a counted /go/ link", () => {
    render(
      <OutboundLink
        url="https://geico.wd1.myworkdayjobs.com/External/job/123"
        goPath="/go/job/geico-claims"
      >
        Apply at source
      </OutboundLink>,
    );
    const link = screen.getByRole("link", { name: "Apply at source" });
    expect(link).toHaveAttribute("href", "/go/job/geico-claims");
    expect(link).toHaveAttribute("rel", "noreferrer nofollow");
    expect(link).toHaveAttribute("target", "_blank");
    expect(outboundDestination(anchor(link), PAGE)?.hostname).toBe(
      "geico.wd1.myworkdayjobs.com",
    );
  });

  it("uses the real URL directly when there is no counted route", () => {
    render(
      <OutboundLink url="https://example.org/event" goPath={null}>
        Event
      </OutboundLink>,
    );
    expect(screen.getByRole("link", { name: "Event" })).toHaveAttribute(
      "href",
      "https://example.org/event",
    );
  });

  it("ignores ordinary on-site links", () => {
    render(<a href="/jobs">All jobs</a>);
    expect(
      outboundDestination(
        anchor(screen.getByRole("link", { name: "All jobs" })),
        PAGE,
      ),
    ).toBeNull();
  });
});
