import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PublicMapItem } from "./types";

let pathname = "/";

vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

vi.mock("next/dynamic", () => ({
  default: () =>
    function MapStub({
      items,
      hoveredId,
      temporalFocus,
      onSelect,
    }: {
      items: readonly PublicMapItem[];
      hoveredId: string | null;
      temporalFocus: {
        id: string;
        state: "happening" | "soon";
        label: string;
      } | null;
      onSelect: (id: string) => void;
    }) {
      return (
        <div
          aria-label="Map stub"
          data-hovered-id={hoveredId ?? undefined}
          data-temporal-focus={temporalFocus?.id}
          data-temporal-state={temporalFocus?.state}
          data-temporal-label={temporalFocus?.label}
        >
          {items
            .filter((item) => item.geometry)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
              >
                Map marker {item.title}
              </button>
            ))}
        </div>
      );
    },
}));

import { PublicMapShell } from "./PublicMapShell";

const items: PublicMapItem[] = [
  {
    id: "job:1",
    kind: "job",
    title: "Civic designer",
    organization: "City studio",
    summary: "Apply with the source.",
    locationLabel: "Buffalo area",
    facts: ["Buffalo area", "Pay not published"],
    sourceName: "City studio",
    sourceUrl: "https://example.com/job",
    detailPath: "/jobs/1",
    image: null,
    date: null,
    freshnessLabel: "Checked Aug 12",
    geometry: {
      coordinates: [-78.8784, 42.8864],
      precision: "area",
      label: "Buffalo area",
      provider: "curated-area",
      confidence: 0.72,
      verifiedAt: "2026-08-17",
    },
  },
  {
    id: "event:1",
    kind: "event",
    title: "Build night",
    organization: "Hosted by Makers Buffalo",
    summary: "For local builders.",
    locationLabel: "469 Franklin Street",
    facts: ["2026-08-20 11:30 AM to 1:30 PM", "469 Franklin Street"],
    sourceName: "Makers Buffalo",
    sourceUrl: "https://example.com/event",
    detailPath: "/events/1",
    image: null,
    date: "2026-08-20",
    freshnessLabel: "Host-published event",
    geometry: {
      coordinates: [-78.8749, 42.8992],
      precision: "address",
      label: "469 Franklin Street",
      provider: "openstreetmap-nominatim",
      confidence: 0.98,
      verifiedAt: "2026-08-17",
    },
  },
];

const nowIso = "2026-08-18T20:22:00Z";

describe("PublicMapShell", () => {
  it("provides a focusable results target and announces map loading", () => {
    render(<PublicMapShell items={items} nowIso={nowIso} />);

    expect(
      screen.getByRole("region", { name: "Local results" }),
    ).toHaveAttribute("tabindex", "-1");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading the public map",
    );
  });

  beforeEach(() => {
    vi.unstubAllGlobals();
    pathname = "/";
    window.history.replaceState(null, "", "/");
    window.localStorage.clear();
    if (!globalThis.CSS) {
      Object.defineProperty(globalThis, "CSS", { value: {} });
    }
    if (!globalThis.CSS.escape) {
      globalThis.CSS.escape = (value) => value;
    }
  });

  it("synchronizes list selection, inspector focus, URL state, and focus restoration", async () => {
    const user = userEvent.setup();
    render(<PublicMapShell items={items} nowIso={nowIso} />);

    const eventRow = document.querySelector<HTMLButtonElement>(
      '[data-map-item-id="event:1"]',
    );
    expect(eventRow).not.toBeNull();
    if (!eventRow) {
      throw new Error("Event result row was not rendered");
    }
    await user.click(eventRow);

    expect(eventRow).toHaveAttribute("aria-current", "true");
    expect(window.location.search).toContain("item=event%3A1");

    const inspector = screen.getByRole("complementary", {
      name: "Build night details",
    });
    expect(inspector).toHaveFocus();
    expect(window.location.search).toContain("item=event%3A1");
    expect(
      screen.getByText("Aug 20, 2026 · 11:30 AM to 1:30 PM"),
    ).toBeInTheDocument();
    expect(screen.getByText("Host-published event")).toBeInTheDocument();
    expect(
      screen.getByText("469 Franklin Street", { selector: "strong" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: "View verified details for Build night",
      }),
    ).toHaveAttribute("href", "/events/1");
    expect(
      screen.getByRole("link", { name: "Continue to host" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Save for later" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Close details" }));
    expect(eventRow).toHaveFocus();
    expect(window.location.search).toContain("item=event%3A1");
    expect(
      screen.queryByRole("complementary", { name: "Build night details" }),
    ).not.toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(window.location.search).not.toContain("item=");
  });

  it("uses the same selection seam for a map marker", async () => {
    const user = userEvent.setup();
    render(<PublicMapShell items={items} nowIso={nowIso} />);

    await user.click(
      screen.getByRole("button", { name: "Map marker Civic designer" }),
    );

    expect(
      screen.getByRole("heading", { name: "Civic designer" }),
    ).toBeInTheDocument();
    expect(window.location.search).toContain("item=job%3A1");
  });

  it("shows exact and relative event time and gives one soon marker temporal focus", () => {
    pathname = "/events";
    const soonEvent: PublicMapItem = {
      ...items[1]!,
      id: "event:soon",
      title: "Evening build room",
      facts: ["2026-08-18 5:00 PM to 6:30 PM", "469 Franklin Street"],
      date: "2026-08-18",
      eventTiming: {
        startDate: "2026-08-18",
        endDate: "2026-08-18",
        startMinutes: 17 * 60,
        endMinutes: 18 * 60 + 30,
      },
    };

    render(<PublicMapShell items={[soonEvent]} nowIso={nowIso} />);

    expect(
      screen.getByRole("group", { name: "Event time" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Upcoming" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.getByRole("heading", { name: "Starting soon" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Today · 5 PM")).toBeInTheDocument();
    expect(screen.getByText("in 38 min")).toBeInTheDocument();
    expect(screen.getByLabelText("Map stub")).toHaveAttribute(
      "data-temporal-focus",
      "event:soon",
    );
    expect(screen.getByLabelText("Map stub")).toHaveAttribute(
      "data-temporal-label",
      "5 PM · in 38 min",
    );
  });

  it("describes a multi-location organization without calling it unpositioned", async () => {
    const user = userEvent.setup();
    const regionalEmployer: PublicMapItem = {
      ...items[0]!,
      id: "organization:regional",
      title: "Regional employer",
      geometry: null,
      mapPlacements: [
        {
          geometry: items[0]!.geometry!,
          count: 2,
        },
        {
          geometry: {
            ...items[0]!.geometry!,
            coordinates: [-79.0377, 43.0962],
            label: "Niagara Falls area",
          },
          count: 1,
        },
      ],
    };
    render(<PublicMapShell items={[regionalEmployer]} nowIso={nowIso} />);

    const row = document.querySelector<HTMLButtonElement>(
      '[data-map-item-id="organization:regional"]',
    );
    if (!row) {
      throw new Error("Regional employer row was not rendered");
    }
    await user.click(row);
    await user.click(row);

    expect(
      screen.getByText("2 mapped job geographies", { selector: "strong" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Source-linked locations/)).toBeInTheDocument();
    expect(
      screen.queryByText("No map position published"),
    ).not.toBeInTheDocument();
  });

  it("dismisses the inspector with Escape and restores focus", async () => {
    const user = userEvent.setup();
    render(<PublicMapShell items={items} nowIso={nowIso} />);
    const eventRow = document.querySelector<HTMLButtonElement>(
      '[data-map-item-id="event:1"]',
    );
    if (!eventRow) {
      throw new Error("Event result row was not rendered");
    }

    await user.click(eventRow);
    expect(
      screen.getByRole("complementary", { name: "Build night details" }),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");

    expect(
      screen.queryByRole("complementary", { name: "Build night details" }),
    ).not.toBeInTheDocument();
    expect(eventRow).toHaveFocus();
    expect(eventRow).toHaveAttribute("aria-current", "true");
    expect(window.location.search).toContain("item=event%3A1");

    await user.keyboard("{Escape}");
    expect(eventRow).not.toHaveAttribute("aria-current");
    expect(window.location.search).not.toContain("item=");
  });

  it("cycles through results that share one map section", async () => {
    const user = userEvent.setup();
    const secondEvent: PublicMapItem = {
      ...items[1]!,
      id: "event:2",
      title: "Civic supper",
      detailPath: "/events/2",
    };
    render(<PublicMapShell items={[...items, secondEvent]} nowIso={nowIso} />);

    await user.click(
      screen.getByRole("button", { name: "Map marker Build night" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Map marker Build night" }),
    );
    expect(screen.getByText(/of 2 here/)).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: "Show next result at this location",
      }),
    );

    expect(
      screen.getByRole("heading", { name: "Civic supper" }),
    ).toBeInTheDocument();
    expect(window.location.search).toContain("item=event%3A2");
  });

  it("keeps large area groups navigable without overflowing progress dots", async () => {
    const user = userEvent.setup();
    const areaItems = Array.from(
      { length: 10 },
      (_, index): PublicMapItem => ({
        ...items[0]!,
        id: `job:${index + 1}`,
        title: `Buffalo role ${index + 1}`,
      }),
    );
    render(<PublicMapShell items={areaItems} nowIso={nowIso} />);

    await user.click(
      screen.getByRole("button", { name: "Map marker Buffalo role 1" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Map marker Buffalo role 1" }),
    );
    expect(screen.getByText(/of 10 here/)).toBeInTheDocument();
    expect(
      document.querySelectorAll('[class*="groupProgress"] i'),
    ).toHaveLength(0);
    expect(
      screen.getByRole("button", {
        name: "Show next result at this location",
      }),
    ).toBeInTheDocument();
  });

  it("lifts the matching map point while a result row has focus", () => {
    render(<PublicMapShell items={items} nowIso={nowIso} />);

    const eventRow = document.querySelector<HTMLButtonElement>(
      '[data-map-item-id="event:1"]',
    );
    expect(eventRow).not.toBeNull();
    act(() => eventRow?.focus());

    expect(screen.getByLabelText("Map stub")).toHaveAttribute(
      "data-hovered-id",
      "event:1",
    );

    act(() => eventRow?.blur());
    expect(screen.getByLabelText("Map stub")).not.toHaveAttribute(
      "data-hovered-id",
    );
  });

  it("opens /jobs accountlessly and keeps at least one layer visible", async () => {
    const user = userEvent.setup();
    pathname = "/jobs";
    window.history.replaceState(null, "", "/jobs");
    render(<PublicMapShell items={items} nowIso={nowIso} />);

    expect(
      document.querySelector('[data-map-item-id="job:1"]'),
    ).toBeInTheDocument();
    expect(
      document.querySelector('[data-map-item-id="event:1"]'),
    ).not.toBeInTheDocument();
    const jobsLayer = screen.getByRole("button", {
      name: "Jobs is the only visible layer",
    });
    expect(jobsLayer).toHaveAttribute("aria-pressed", "true");
    expect(jobsLayer).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("button", { name: "Show Events" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    await user.click(jobsLayer);
    expect(jobsLayer).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Show Events" }));
    expect(window.location.pathname).toBe("/");
    expect(window.location.search).toContain("layers=job%2Cevent");
    expect(
      screen.getByRole("button", { name: "Hide Jobs" }),
    ).not.toHaveAttribute("aria-disabled");
    expect(screen.getByRole("button", { name: "Hide Events" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await user.click(screen.getByRole("button", { name: "Hide Jobs" }));
    expect(window.location.pathname).toBe("/events");
    expect(window.location.search).toBe("");
  });

  it("does not repeat Places above a place-only result list", async () => {
    const user = userEvent.setup();
    render(<PublicMapShell items={items} nowIso={nowIso} />);

    await user.click(screen.getByRole("button", { name: "Hide Jobs" }));
    await user.click(screen.getByRole("button", { name: "Hide Events" }));

    expect(
      screen.queryByRole("heading", { name: "Places" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("No account required")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Places is the only visible layer" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("uses an ordinary-language search to change the existing map and results", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          query: "a beginner event where I can build",
          goal: "find",
          layers: ["job", "event", "place"],
          mode: "ai",
          interpretation: "A beginner-friendly event for making something",
          criteria: [
            {
              id: "beginner",
              label: "Experience",
              value: "Beginners welcome",
              strength: "preferred",
            },
          ],
          matches: [
            {
              id: "event:1",
              score: 82,
              why: ["The published audience welcomes learning or beginners"],
              gaps: [],
              matchingOpeningIds: [],
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<PublicMapShell items={items} nowIso={nowIso} />);
    expect(
      screen.queryByRole("searchbox", { name: "Search the Buffalo map" }),
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Ask the Buffalo map" }),
    );
    expect(
      screen.getByRole("heading", {
        name: "What are you trying to make happen in Buffalo?",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/use published local sources and keep the map in view/i),
    ).toBeInTheDocument();
    const input = screen.getByRole("searchbox", {
      name: "Search the Buffalo map",
    });
    expect(input.tagName).toBe("INPUT");
    await user.type(input, "a beginner event where I can build");
    await user.click(
      screen.getByRole("button", { name: "Find matching results" }),
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/map/search",
      expect.objectContaining({ method: "POST" }),
    );
    expect(
      await screen.findByText(
        "A beginner-friendly event for making something. Open a source before acting.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("The published audience welcomes learning or beginners"),
    ).toBeInTheDocument();
    expect(
      document.querySelector('[data-map-item-id="event:1"]'),
    ).toBeInTheDocument();
    expect(
      document.querySelector('[data-map-item-id="job:1"]'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Bring what you are trying to do" }),
    ).toHaveAttribute(
      "href",
      "/open-cohort?from=map&q=a+beginner+event+where+I+can+build#interest",
    );

    await user.click(
      screen.getByRole("button", {
        name: "Close Ask and show all map results",
      }),
    );
    expect(
      screen.getByRole("button", { name: "Ask the Buffalo map" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("searchbox", { name: "Search the Buffalo map" }),
    ).not.toBeInTheDocument();
    expect(
      document.querySelector('[data-map-item-id="job:1"]'),
    ).toBeInTheDocument();

    vi.unstubAllGlobals();
  });

  it("offers an editable Open Cohort continuation when a making request has no strong match", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            query: "I want to learn AI and build an app",
            goal: "make",
            layers: ["job", "event", "place"],
            mode: "ai",
            interpretation: "Learning AI while building an app",
            criteria: [],
            matches: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    render(<PublicMapShell items={items} nowIso={nowIso} />);
    await user.click(
      screen.getByRole("button", { name: "Ask the Buffalo map" }),
    );
    const input = screen.getByRole("searchbox", {
      name: "Search the Buffalo map",
    });
    await user.type(input, "I want to learn AI and build an app");
    await user.click(
      screen.getByRole("button", { name: "Find matching results" }),
    );

    expect(
      await screen.findByText(
        "The map can find possible support, but it cannot make this for you.",
      ),
    ).toBeInTheDocument();
    const continuation = screen.getByRole("link", {
      name: /^Bring this question to Open Cohort/,
    });
    expect(continuation).toHaveAttribute(
      "href",
      "/open-cohort?from=map&q=I+want+to+learn+AI+and+build+an+app#interest",
    );
    expect(screen.getByText(/words stay editable/i)).toBeInTheDocument();
  });
});
