import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AnalyticsService from "@/services/analyticsService";
import { NextRouterFrame } from "@/test/NextRouterFrame";

import { OutboundLink } from "./OutboundLink";
import { outboundDestination, PublicAnalytics } from "./PublicAnalytics";

const PAGE = "https://buffaloprojects.com/jobs/geico-claims";

afterEach(() => vi.restoreAllMocks());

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

  it.each(["javascript:alert(1)", "data:text/plain,example", "http://[bad"])(
    "ignores unsafe or malformed outbound destinations: %s",
    (url) => {
      render(
        <OutboundLink url={url} goPath={null}>
          Unsafe source
        </OutboundLink>,
      );
      expect(
        outboundDestination(anchor(screen.getByRole("link")), PAGE),
      ).toBeNull();
    },
  );
});

describe("public source actions", () => {
  function prepare() {
    vi.spyOn(AnalyticsService, "getConsentState").mockReturnValue("granted");
    vi.spyOn(AnalyticsService, "initialize").mockResolvedValue(undefined);
    vi.spyOn(AnalyticsService, "pageView").mockImplementation(() => undefined);
    return vi
      .spyOn(AnalyticsService, "track")
      .mockImplementation(() => undefined);
  }

  it.each([
    ["job", "job_source", "/go/job/geico-claims"],
    ["event", "event_source", "/go/event/buffalo-build-day?to=source"],
  ])(
    "records an explicit %s source independently of its containing page",
    (_kind, linkKind, goPath) => {
      const track = prepare();
      render(
        <NextRouterFrame pathname="/guides/learn-ai-buffalo">
          <PublicAnalytics />
          <OutboundLink
            url="https://example.org/listing?private=token"
            goPath={goPath}
          >
            <span>Open listing</span>
          </OutboundLink>
        </NextRouterFrame>,
      );
      fireEvent.click(screen.getByText("Open listing"));

      expect(track).toHaveBeenCalledOnce();
      expect(track).toHaveBeenCalledWith("source_opened", {
        destination_host: "example.org",
        link_kind: linkKind,
        source_path: "/guides/learn-ai-buffalo",
        source_id: goPath.includes("geico")
          ? "geico-claims"
          : "buffalo-build-day",
      });
      expect(JSON.stringify(track.mock.calls)).not.toContain("private=token");
    },
  );

  it("keeps footer and social exits out of source outcomes on Jobs pages", () => {
    const track = prepare();
    render(
      <NextRouterFrame pathname="/jobs/geico-claims">
        <PublicAnalytics />
        <a
          href="https://linkedin.com/company/buffalo-projects"
          target="_blank"
          rel="noreferrer"
        >
          LinkedIn
        </a>
      </NextRouterFrame>,
    );
    fireEvent.click(screen.getByRole("link", { name: "LinkedIn" }));

    expect(track).toHaveBeenCalledWith("outbound_click", {
      destination_host: "linkedin.com",
      link_kind: "external_link",
      source_path: "/jobs/geico-claims",
    });
    expect(track).not.toHaveBeenCalledWith("source_opened", expect.anything());
  });

  it("requires both an explicit source marker and a valid same-origin counted route", () => {
    const track = prepare();
    render(
      <NextRouterFrame pathname="/events">
        <PublicAnalytics />
        <OutboundLink url="https://example.org/event" goPath={null}>
          Direct source
        </OutboundLink>
        <OutboundLink
          url="https://example.org/event"
          goPath="https://other.example/go/event/build-day"
        >
          Other host
        </OutboundLink>
        <OutboundLink
          url="https://example.org/event"
          goPath="/go/event/build-day?to=invalid"
        >
          Invalid route
        </OutboundLink>
        <a href="/go/job/geico-claims" target="_blank" rel="noreferrer">
          Unmarked route
        </a>
      </NextRouterFrame>,
    );
    for (const name of [
      "Direct source",
      "Other host",
      "Invalid route",
      "Unmarked route",
    ]) {
      fireEvent.click(screen.getByRole("link", { name }));
    }

    expect(track).not.toHaveBeenCalledWith("source_opened", expect.anything());
    expect(
      track.mock.calls.filter(([name]) => name === "outbound_click"),
    ).toHaveLength(3);
  });

  it.each(["denied", "unset"] as const)(
    "does not report source actions with %s consent",
    (consent) => {
      const track = prepare();
      vi.mocked(AnalyticsService.getConsentState).mockReturnValue(consent);
      render(
        <NextRouterFrame pathname="/jobs">
          <PublicAnalytics />
          <OutboundLink
            url="https://example.org/job"
            goPath="/go/job/geico-claims"
          >
            Source
          </OutboundLink>
        </NextRouterFrame>,
      );
      fireEvent.click(screen.getByRole("link", { name: "Source" }));

      expect(track).not.toHaveBeenCalled();
      expect(AnalyticsService.initialize).not.toHaveBeenCalled();
    },
  );
});
