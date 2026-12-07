import {
  act,
  fireEvent,
  render as renderView,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as NextDynamic from "next/dynamic";
import type { ReactElement } from "react";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { useAuthStore } from "@/stores/authStore";
import { mockUser } from "@/test/setup/firebase-mocks";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  PublicSearchRequestSchema,
  type PublicSearchRequest,
  type PublicSearchResponse,
} from "./searchContract";
import type { PublicMapItem } from "./types";
import {
  projectPublicMapFieldItem,
  type PublicMapFieldProjection,
} from "./projections";

const navigation = vi.hoisted(() => ({ push: vi.fn() }));
let pathname = "/";

vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

vi.mock("next/dynamic", async () => {
  const actual = await vi.importActual<typeof NextDynamic>("next/dynamic");
  return {
    default: (
      loader: Parameters<typeof actual.default>[0],
      options?: Parameters<typeof actual.default>[1],
    ) =>
      options?.ssr !== false
        ? actual.default(loader, options)
        : function MapStub({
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
  };
});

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
    space: {
      slug: "469-franklin",
      name: "469 Franklin",
      status: "planned",
      statusLabel: "Draft Space record",
      href: "/spaces/469-franklin",
    },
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
const inspectorFixtures = new Map<string, PublicMapItem>();

function fieldProjection(
  sourceItems: readonly PublicMapItem[],
  jobsEvidence: PublicMapFieldProjection["data"]["jobsEvidence"] = {
    status: "current",
    checkedAt: nowIso,
  },
): PublicMapFieldProjection {
  sourceItems.forEach((item) => inspectorFixtures.set(item.id, item));
  const projected = sourceItems.map(projectPublicMapFieldItem);
  return {
    contractVersion: "1.0.0",
    id: "public.buffalo-field",
    kind: "buffalo-field",
    version: "1.0.0",
    generatedAt: nowIso,
    scope: { kind: "public" },
    evidence: [],
    data: {
      asOf: "2026-08-18",
      counts: { jobs: 1, events: 1, places: 1 },
      items: projected,
      jobsEvidence,
    },
  };
}

function render(ui: ReactElement) {
  return renderView(ui, { wrapper: MotionProvider });
}

describe("PublicMapShell", () => {
  it("explains expired evidence instead of blaming an empty job search", () => {
    pathname = "/jobs";
    window.history.replaceState(null, "", "/jobs");
    render(
      <PublicMapShell
        field={fieldProjection([], {
          status: "expired",
          checkedAt: "2026-08-26T17:17:15.756Z",
        })}
        nowIso={nowIso}
      />,
    );

    expect(
      screen.getByText("Job source checks are out of date."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Last checked August 26, 2026\./),
    ).toHaveTextContent("paused these listings");
    expect(
      screen.queryByText("No openings are listed right now."),
    ).not.toBeInTheDocument();
    pathname = "/";
    window.history.replaceState(null, "", "/");
  });

  it("does not describe genuinely empty job evidence as expired", () => {
    pathname = "/jobs";
    window.history.replaceState(null, "", "/jobs");
    render(
      <PublicMapShell
        field={fieldProjection([], { status: "empty", checkedAt: null })}
        nowIso={nowIso}
      />,
    );

    expect(
      screen.queryByText("Job source checks are out of date."),
    ).not.toBeInTheDocument();
    // No search was typed, so the empty list never blames one.
    expect(
      screen.getByText("No openings are listed right now."),
    ).toBeInTheDocument();
    pathname = "/";
    window.history.replaceState(null, "", "/");
  });

  it("provides a focusable results target and announces map loading", () => {
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);

    expect(
      screen.getByRole("heading", { name: "Explore Buffalo" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Buffalo right now")).not.toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Local results" }),
    ).toHaveAttribute("tabindex", "-1");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading the public map",
    );
  });

  it("refreshes a live surface from its server clock seed immediately", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-20T15:45:00.000Z"));
    try {
      pathname = "/events";
      window.history.replaceState(null, "", "/events");
      const happeningEvent: PublicMapItem = {
        ...items[1]!,
        eventTiming: {
          startDate: "2026-08-20",
          endDate: "2026-08-20",
          startMinutes: 11 * 60 + 30,
          endMinutes: 13 * 60 + 30,
        },
      };
      render(
        <PublicMapShell
          field={fieldProjection([happeningEvent])}
          nowIso={nowIso}
          liveClock
        />,
      );

      expect(screen.getByLabelText("Map stub")).toHaveAttribute(
        "data-temporal-state",
        "happening",
      );
      const visibility = vi.spyOn(document, "visibilityState", "get");
      try {
        visibility.mockReturnValue("hidden");
        act(() => {
          document.dispatchEvent(new Event("visibilitychange"));
        });
        act(() => {
          vi.advanceTimersByTime(3 * 60 * 60 * 1000);
        });
        expect(screen.getByLabelText("Map stub")).toHaveAttribute(
          "data-temporal-state",
          "happening",
        );
        visibility.mockReturnValue("visible");
        act(() => {
          document.dispatchEvent(new Event("visibilitychange"));
        });
        expect(screen.getByLabelText("Map stub")).not.toHaveAttribute(
          "data-temporal-state",
          "happening",
        );
      } finally {
        visibility.mockRestore();
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens the cohort deep link and returns keyboard focus when dismissed", async () => {
    window.history.replaceState(null, "", "/?cohorts");
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);
    const heading = await screen.findByRole("heading", {
      name: /Introducing.*Cohorts/s,
    });
    expect(heading).toHaveFocus();
    expect(
      screen.getByRole("link", { name: "Register interest: Business leaders" }),
    ).toHaveAttribute("href", "/cohorts/interest?group=business");
    expect(
      screen.queryByRole("button", { name: "Show map" }),
    ).not.toBeInTheDocument();
    fireEvent.keyDown(heading, { key: "Escape" });
    expect(new URLSearchParams(window.location.search).has("cohorts")).toBe(
      false,
    );
    expect(screen.getByLabelText("Search the Buffalo map")).toHaveFocus();
    expect(
      screen.queryByRole("heading", { name: /Introducing.*Cohorts/s }),
    ).not.toBeInTheDocument();
  });

  it("routes from cohorts to Saved and clears the cohort panel", async () => {
    window.history.replaceState(null, "", "/?cohorts=1");
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Saved, 0 items" }));
    expect(new URLSearchParams(window.location.search).has("cohorts")).toBe(
      false,
    );
    expect(new URLSearchParams(window.location.search).get("saved")).toBe("1");
    expect(
      screen.queryByRole("heading", { name: /Introducing.*Cohorts/s }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Saved, 0 items" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("restores Saved from its URL and clears it when toggled off", async () => {
    window.history.replaceState(null, "", "/?saved=1");
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);
    const user = userEvent.setup();
    const savedButton = screen.getByRole("button", { name: "Saved, 0 items" });
    expect(savedButton).toHaveAttribute("aria-pressed", "true");
    await user.click(savedButton);
    expect(new URLSearchParams(window.location.search).has("saved")).toBe(
      false,
    );
    expect(savedButton).toHaveAttribute("aria-pressed", "false");
  });

  beforeEach(() => {
    useAuthStore.setState({ user: null, initialized: true });
    inspectorFixtures.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const id = decodeURIComponent(String(input).split("/").pop() ?? "");
        const item = inspectorFixtures.get(id);
        if (!item) {
          return new Response(null, { status: 404 });
        }
        return Response.json({
          contractVersion: "1.0.0",
          id: "public.object-inspector",
          kind: "object-inspector",
          version: "1.0.0",
          generatedAt: nowIso,
          scope: { kind: "public" },
          evidence: [],
          data: { item },
        });
      }),
    );
    vi.stubEnv("NEXT_PUBLIC_RELEASE_INTRO_UNTIL", "2999-10-01T00:00:00.000Z");
    pathname = "/";
    window.history.replaceState(null, "", "/");
    window.localStorage.clear();
    window.localStorage.setItem(
      "buffalo-projects:new-chapter-introduction:v1",
      "dismissed",
    );
    if (!globalThis.CSS) {
      Object.defineProperty(globalThis, "CSS", { value: {} });
    }
    if (!globalThis.CSS.escape) {
      globalThis.CSS.escape = (value) => value;
    }
  });

  it("links a planned Space without relabeling its independently hosted Event", async () => {
    const user = userEvent.setup();
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);

    await user.click(
      document.querySelector<HTMLButtonElement>(
        '[data-map-item-id="event:1"]',
      )!,
    );

    // The row sits under the Events heading, so only the details name its kind.
    expect(await screen.findAllByText("External event")).toHaveLength(1);
    expect(screen.queryByText("MEET")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "469 Franklin" })).toHaveAttribute(
      "href",
      "/spaces/469-franklin",
    );
    expect(screen.getByText(/Draft Space record/)).toBeInTheDocument();
  });

  it("renders result rows as crawlable links that still open the inspector", () => {
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);

    const jobRow = document.querySelector('[data-map-item-id="job:1"]');
    expect(jobRow?.tagName).toBe("A");
    expect(jobRow).toHaveAttribute("href", "/jobs/1");

    // fireEvent returns false when the handler prevented navigation.
    expect(fireEvent.click(jobRow!, { button: 0 })).toBe(false);
    expect(jobRow).toHaveAttribute("aria-current", "true");
    expect(fireEvent.click(jobRow!, { button: 0, metaKey: true })).toBe(true);
  });

  it("starts loading details on press and shows what the list knows at once", () => {
    const requests: string[] = [];
    vi.mocked(globalThis.fetch).mockImplementation((input) => {
      requests.push(String(input));
      return new Promise<Response>(() => undefined);
    });
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);

    const row = document.querySelector('[data-map-item-id="event:1"]')!;
    fireEvent.pointerDown(row);
    expect(requests).toEqual(["/api/map/objects/event%3A1"]);
    fireEvent.click(row, { button: 0 });
    // The press already asked; opening reuses that request.
    expect(requests).toHaveLength(1);
    const details = screen.getByRole("complementary", {
      name: "Build night details",
    });
    expect(details).toHaveTextContent("469 Franklin Street");
    expect(within(details).getByRole("status")).toHaveTextContent(
      "Loading source-backed details",
    );
  });

  it("lists crawlable browse links, such as event topics, after the results", () => {
    render(
      <PublicMapShell
        field={fieldProjection(items)}
        nowIso={nowIso}
        browseLabel="Browse Buffalo events by topic"
        browseLinks={[
          { href: "/events/this-week", label: "This week in Buffalo" },
          { href: "/events/topic/tech", label: "Tech & AI events" },
        ]}
      />,
    );

    const browse = screen.getByRole("navigation", {
      name: "Browse Buffalo events by topic",
    });
    expect(
      within(browse)
        .getAllByRole("link")
        .map((link) => [link.tagName, link.getAttribute("href")]),
    ).toEqual([
      ["A", "/events/this-week"],
      ["A", "/events/topic/tech"],
    ]);
  });

  it("ends the results with links to About, the guides, and the legal pages", () => {
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);

    const site = screen.getByRole("navigation", {
      name: "About Buffalo Projects",
    });
    const hrefs = within(site)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(
      expect.arrayContaining(["/about", "/legal/privacy", "/legal/terms"]),
    );
  });

  it("synchronizes list selection, inspector focus, URL state, and focus restoration", async () => {
    const user = userEvent.setup();
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);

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

    expect(
      await screen.findByText("Aug 20, 2026 · 11:30 AM to 1:30 PM"),
    ).toBeInTheDocument();
    const inspector = screen.getByRole("complementary", {
      name: "Build night details",
    });
    expect(inspector).toHaveFocus();
    expect(window.location.search).toContain("item=event%3A1");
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
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);

    await user.click(
      screen.getByRole("button", { name: "Map marker Civic designer" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Civic designer" }),
    ).toBeInTheDocument();
    expect(window.location.search).toContain("item=job%3A1");
  });

  it("shows exact and relative event time and gives one soon marker temporal focus", () => {
    pathname = "/events";
    window.history.replaceState(null, "", "/events");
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

    render(
      <PublicMapShell field={fieldProjection([soonEvent])} nowIso={nowIso} />,
    );

    expect(
      screen.getByRole("radiogroup", { name: "Event time" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Upcoming" })).toBeChecked();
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
    render(
      <PublicMapShell
        field={fieldProjection([regionalEmployer])}
        nowIso={nowIso}
      />,
    );

    const row = document.querySelector<HTMLButtonElement>(
      '[data-map-item-id="organization:regional"]',
    );
    if (!row) {
      throw new Error("Regional employer row was not rendered");
    }
    await user.click(row);
    await user.click(row);

    expect(
      await screen.findByText("2 mapped job geographies", {
        selector: "strong",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Source-linked locations/)).toBeInTheDocument();
    expect(
      screen.queryByText("No map position published"),
    ).not.toBeInTheDocument();
  });

  it("dismisses the inspector with Escape and restores focus", async () => {
    const user = userEvent.setup();
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);
    const eventRow = document.querySelector<HTMLButtonElement>(
      '[data-map-item-id="event:1"]',
    );
    if (!eventRow) {
      throw new Error("Event result row was not rendered");
    }

    await user.click(eventRow);
    expect(
      await screen.findByRole("complementary", { name: "Build night details" }),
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
    render(
      <PublicMapShell
        field={fieldProjection([...items, secondEvent])}
        nowIso={nowIso}
      />,
    );

    await user.click(
      screen.getByRole("button", { name: "Map marker Build night" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Map marker Build night" }),
    );
    expect(await screen.findByText(/of 2 here/)).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: "Show next result at this location",
      }),
    );

    expect(
      await screen.findByRole("heading", { name: "Civic supper" }),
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
    render(
      <PublicMapShell field={fieldProjection(areaItems)} nowIso={nowIso} />,
    );

    await user.click(
      screen.getByRole("button", { name: "Map marker Buffalo role 1" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Map marker Buffalo role 1" }),
    );
    expect(await screen.findByText(/of 10 here/)).toBeInTheDocument();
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
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);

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

  it("supports keyboard navigation between map lenses", async () => {
    const user = userEvent.setup();
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);
    await user.click(screen.getByRole("radio", { name: "All" }));
    expect(screen.getByRole("radio", { name: "All" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Jobs" })).toBeChecked();
  });

  it("explains an empty Saved event view without inventing a search", async () => {
    pathname = "/events";
    window.history.replaceState(null, "", "/events");
    const user = userEvent.setup();
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);
    await user.click(screen.getByRole("button", { name: "Saved, 0 items" }));
    expect(screen.getByText("No saved events in this view.")).toBeVisible();
    expect(
      screen.getByText("Turn off Saved to return to every published result."),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Saved, 0 items" }));
    expect(
      screen.queryByText("No saved events in this view."),
    ).not.toBeInTheDocument();
  });

  it("opens /jobs accountlessly and treats categories as lenses", async () => {
    const user = userEvent.setup();
    pathname = "/jobs";
    window.history.replaceState(null, "", "/jobs");
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);

    expect(
      document.querySelector('[data-map-item-id="job:1"]'),
    ).toBeInTheDocument();
    expect(
      document.querySelector('[data-map-item-id="event:1"]'),
    ).not.toBeInTheDocument();
    const jobsLayer = screen.getByRole("radio", { name: "Jobs" });
    expect(jobsLayer).toBeChecked();
    expect(screen.getByRole("radio", { name: "Events" })).not.toBeChecked();

    await user.click(jobsLayer);
    expect(jobsLayer).toBeChecked();

    await user.click(screen.getByRole("radio", { name: "Events" }));
    expect(window.location.pathname).toBe("/events");
    expect(window.location.search).toBe("");
    expect(screen.getByRole("radio", { name: "Jobs" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "Events" })).toBeChecked();

    await user.click(screen.getByRole("radio", { name: "All" }));
    expect(window.location.pathname).toBe("/");
    expect(window.location.search).toBe("");
    expect(screen.getByRole("radio", { name: "All" })).toBeChecked();
  });

  it("orders job organizations by classified builder fit on request", async () => {
    const user = userEvent.setup();
    pathname = "/jobs";
    window.history.replaceState(null, "", "/jobs");
    const opening = (id: string, builderFit: number | null) => ({
      id,
      title: `Opening ${id}`,
      description: null,
      detailPath: `/jobs/${id}`,
      sourceUrl: null,
      locationLabel: "Buffalo area",
      compensation: null,
      deadline: null,
      freshnessLabel: "Checked Aug 12",
      sector: "technology",
      workMode: "unknown",
      employmentType: "full_time",
      annualMinimumPay: null,
      noDegreeRequired: false,
      degreeBasis: null,
      builderFit,
      skills: [],
    });
    const jobs: PublicMapItem[] = [
      { ...items[0]!, id: "job:plain", openings: [opening("clerk", 0)] },
      { ...items[0]!, id: "job:unrated", openings: [opening("aide", null)] },
      { ...items[0]!, id: "job:studio", openings: [opening("founding", 1)] },
    ];
    render(<PublicMapShell field={fieldProjection(jobs)} nowIso={nowIso} />);

    const order = screen.getByRole("combobox", { name: "Order openings" });
    expect(order).toHaveValue("nearby");
    await user.selectOptions(order, "For builders");
    const rows = [...document.querySelectorAll("[data-map-item-id]")].map(
      (row) => row.getAttribute("data-map-item-id"),
    );
    const firstSeen = (id: string) => rows.indexOf(id);
    expect(firstSeen("job:studio")).toBeLessThan(firstSeen("job:plain"));
    expect(firstSeen("job:plain")).toBeLessThan(firstSeen("job:unrated"));
  });

  it("follows Back navigation from the URL and leaves Escape in search alone", async () => {
    const user = userEvent.setup();
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);
    await user.click(screen.getByRole("radio", { name: "Jobs" }));
    expect(screen.getByRole("radio", { name: "Jobs" })).toBeChecked();

    act(() => {
      window.history.replaceState(null, "", "/events?q=Build&item=event%3A1");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(screen.getByRole("radio", { name: "Events" })).toBeChecked();
    const search = screen.getByRole("combobox", {
      name: "Search the Buffalo map",
    });
    expect(search).toHaveValue("Build");
    search.focus();
    fireEvent.keyDown(search, { key: "Escape" });
    expect(window.location.search).toContain("item=event%3A1");

    act(() => {
      window.history.replaceState(null, "", "/");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(screen.getByRole("radio", { name: "All" })).toBeChecked();
    expect(search).toHaveValue("");
  });

  it("keeps a selected event inspectable when the time filter hides it", async () => {
    const user = userEvent.setup();
    pathname = "/events";
    window.history.replaceState(null, "", "/events");
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);
    await user.click(
      screen.getByRole("button", { name: "Map marker Build night" }),
    );
    await user.click(screen.getByRole("radio", { name: "Now" }));
    expect(window.location.search).toContain("item=event%3A1");
    expect(
      screen.getByRole("complementary", { name: "Build night details" }),
    ).toBeInTheDocument();
  });

  it("keeps the retired Places lens out of the public filters", () => {
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);
    expect(
      screen.queryByRole("radio", { name: "Places" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Cohorts" })).toBeInTheDocument();
  });

  it("offers sign-in from the You menu", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/events?view=list#details");
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);
    await user.click(
      screen.getByRole("button", { name: "Your account", exact: true }),
    );
    expect(
      screen.getByRole("button", { name: "Continue with email" }),
    ).toBeVisible();
  });

  it("completes the search, save, and return loop without an account", async () => {
    const user = userEvent.setup();
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);

    const search = screen.getByRole("combobox", {
      name: "Search the Buffalo map",
    });
    await user.type(search, "Civic");
    expect(document.querySelector('[data-map-item-id="job:1"]')).toBeVisible();
    expect(
      document.querySelector('[data-map-item-id="event:1"]'),
    ).not.toBeInTheDocument();
    expect(window.location.search).toContain("q=Civic");
    // The suggestion list hides the board from assistive tech while open.
    await user.keyboard("{Escape}");

    await user.click(
      screen.getByRole("button", { name: "Save Civic designer" }),
    );
    await user.click(screen.getByRole("button", { name: /Saved/ }));
    expect(screen.getByRole("button", { name: /Saved/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await user.click(screen.getByRole("button", { name: "Clear map search" }));
    expect(window.location.search).not.toContain("q=");
    expect(document.querySelector('[data-map-item-id="job:1"]')).toBeVisible();
    expect(
      document.querySelector('[data-map-item-id="event:1"]'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Ask the Buffalo map" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", {
        name: "Explore Spaces in Buffalo",
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Choose map layers" }),
    ).not.toBeInTheDocument();
  });

  it("records a typed board search once it settles, honoring a declined analytics choice", async () => {
    const calls: Array<{ url: string; init: RequestInit | undefined }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ url: String(input), init });
        return new Response(null, { status: 204 });
      }),
    );
    const beacons = () =>
      calls.filter(({ url }) => url === "/api/map/search/demand");
    const user = userEvent.setup();
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);
    const search = screen.getByRole("combobox", {
      name: "Search the Buffalo map",
    });

    // Typing filters the board locally; no Ask is sent. Search demand must
    // still hear about it, or the board's real searches go unrecorded.
    await user.type(search, "Civic");
    expect(calls.some(({ url }) => url === "/api/map/search")).toBe(false);
    await waitFor(() => expect(beacons()).toHaveLength(1), { timeout: 4_000 });
    const [first] = beacons();
    expect(first?.init?.method).toBe("POST");
    expect(JSON.parse(String(first?.init?.body))).toEqual({
      query: "Civic",
      layers: expect.arrayContaining(["job"]),
    });
    expect(
      new Headers(first?.init?.headers).get("x-analytics-consent"),
    ).toBeNull();

    // The same text is reported once per visit.
    await user.clear(search);
    await user.type(search, "Civic");
    await new Promise((resolve) => setTimeout(resolve, 1_800));
    expect(beacons()).toHaveLength(1);

    localStorage.setItem("buffalo-analytics-consent", "denied");
    try {
      await user.type(search, " studio");
      await waitFor(() => expect(beacons()).toHaveLength(2), {
        timeout: 4_000,
      });
      expect(
        new Headers(beacons()[1]?.init?.headers).get("x-analytics-consent"),
      ).toBe("denied");
    } finally {
      localStorage.removeItem("buffalo-analytics-consent");
    }
  }, 15_000);

  it("asks the map, groups postings, removes a filter, and answers a clarification", async () => {
    const user = userEvent.setup();
    const answer = (clarified: boolean): PublicSearchResponse => ({
      query: "civic work",
      goal: "find",
      layers: ["job", "event", "place"],
      mode: "jev",
      interpretation: "Searching civic",
      criteria: [
        { id: "role", label: "Search", value: "civic", strength: "preferred" },
        {
          id: "work-mode",
          label: "Work style",
          value: "Hybrid",
          strength: "required",
        },
      ],
      filters: {
        goal: "find",
        resultTypes: clarified ? ["job"] : [],
        words: ["civic"],
        locations: [],
        sectors: [],
        workModes: ["hybrid"],
        employmentTypes: [],
        minimumAnnualPay: null,
        noDegree: true,
        entryLevel: false,
        beginnerFriendly: false,
        excluded: [],
      },
      clarification: clarified
        ? null
        : {
            id: "resultType",
            question: "Jobs or events?",
            options: [
              { value: "job", label: "Jobs" },
              { value: "event", label: "Events" },
              { value: "any", label: "Both" },
            ],
          },
      results: [
        {
          kind: "organization",
          id: "job:1",
          title: "City studio",
          path: "/organizations/city-studio",
          location: "Buffalo area",
          logo: null,
          score: 80,
          relevance: { score: 0.75, confidence: 0.9 },
          totalOpenings: 4,
          matchingOpenings: 1,
          postings: [
            {
              id: "posting-1",
              title: "Civic designer",
              detailPath: "/jobs/1",
              sourceUrl: "https://example.com/job",
              location: "Buffalo area",
              pay: null,
              score: 80,
              relevance: { score: 0.75, confidence: 0.9 },
              checks: [
                {
                  criterion: "no-degree",
                  label: "No degree",
                  status: "met",
                  basis: "classified",
                },
                {
                  criterion: "work-mode",
                  label: "Hybrid",
                  status: "met",
                  basis: "posting",
                },
              ],
            },
          ],
        },
      ],
      relaxations: [],
    });
    const bodies: unknown[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input) !== "/api/map/search") {
          return new Response(null, { status: 404 });
        }
        const body = PublicSearchRequestSchema.parse(
          JSON.parse(String(init?.body)),
        );
        bodies.push(body);
        return Response.json(answer(Boolean(body.clarified["resultType"])));
      }),
    );
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);

    await user.type(
      screen.getByRole("combobox", { name: "Search the Buffalo map" }),
      "civic work{Enter}",
    );

    const results = await screen.findByRole("region", {
      name: "Search results",
    });
    const jobs = within(results).getByRole("region", { name: "Jobs" });
    expect(within(jobs).getByText("City studio")).toBeVisible();
    expect(
      within(jobs).getByRole("link", { name: "Civic designer" }),
    ).toHaveAttribute("href", "/jobs/1");
    expect(within(results).getByText("1 result")).toBeVisible();
    // Only removable filters show; the query itself is not a chip.
    const filters = within(results).getByRole("list", { name: "Filters" });
    expect(filters).toHaveTextContent("Hybrid");
    expect(filters).not.toHaveTextContent("civic");
    // Nothing narrates the ranking or names the model.
    expect(results).not.toHaveTextContent(/Jev|% fit|Searching civic/);
    // The answered search places its organization on the map.
    expect(
      screen.getByRole("button", { name: "Map marker Civic designer" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Map marker Build night" }),
    ).not.toBeInTheDocument();
    expect(bodies[0]).toMatchObject({
      query: "civic work",
      history: [],
      clarified: {},
    });

    await user.click(
      within(screen.getByRole("group", { name: "Jobs or events?" })).getByRole(
        "button",
        { name: "Jobs" },
      ),
    );

    await waitFor(() =>
      expect(
        screen.queryByRole("group", { name: "Jobs or events?" }),
      ).not.toBeInTheDocument(),
    );
    expect(bodies[1]).toMatchObject({
      query: "civic work",
      clarified: { resultType: "job" },
    });

    await user.click(screen.getByRole("button", { name: "Remove Hybrid" }));
    await waitFor(() => expect(bodies).toHaveLength(3));
    expect(bodies[2]).toMatchObject({
      query: "civic work",
      clarified: { resultType: "job" },
      removed: ["work-mode"],
    });
    await screen.findByRole("region", { name: "Search results" });

    const search = screen.getByRole("combobox", {
      name: "Search the Buffalo map",
    });
    await user.clear(search);
    await user.type(search, "what about remote ones?{Enter}");
    await waitFor(() => expect(bodies).toHaveLength(4));
    expect(bodies[3]).toMatchObject({
      query: "what about remote ones?",
      history: [{ query: "civic work", interpretation: "Searching civic" }],
      clarified: {},
      removed: [],
    });
  });

  it("suggests places while typing and opens one from the keyboard", async () => {
    const user = userEvent.setup();
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);

    await user.type(
      screen.getByRole("combobox", { name: "Search the Buffalo map" }),
      "buil",
    );
    const search = screen.getByRole("combobox", {
      name: "Search the Buffalo map",
    });
    const list = screen.getByRole("listbox", { name: "Search suggestions" });
    const typed = within(list).getByRole("option", { name: /^buil$/i });
    const place = within(list).getByRole("option", { name: /Build night/ });
    expect(
      within(list).getByRole("group", { name: "Searches" }),
    ).toContainElement(typed);
    expect(
      within(list).getByRole("group", { name: "On the map" }),
    ).toContainElement(place);
    // Typing highlights the words as typed; focus never leaves the box.
    expect(search).toHaveFocus();
    expect(search).toHaveAttribute("aria-activedescendant", typed.id);

    await user.keyboard("{ArrowDown}");
    expect(search).toHaveAttribute("aria-activedescendant", place.id);
    expect(place).toHaveAttribute("data-highlighted");
    await user.keyboard("{ArrowUp}");
    expect(search).toHaveAttribute("aria-activedescendant", typed.id);

    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("listbox", { name: "Search suggestions" }),
    ).not.toBeInTheDocument();
    expect(search).toHaveValue("buil");
    expect(search).toHaveFocus();

    // Typing again brings the list back; Enter opens the highlighted place.
    await user.type(search, "d");
    await user.keyboard("{ArrowDown}{Enter}");

    expect(
      await screen.findByLabelText("Build night details"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("listbox", { name: "Search suggestions" }),
    ).not.toBeInTheDocument();
  });

  it("offers each filter's way back when nothing matches", async () => {
    const user = userEvent.setup();
    const empty: PublicSearchResponse = {
      query: "remote civic work",
      goal: "find",
      layers: ["job", "event", "place"],
      mode: "local",
      interpretation: "",
      criteria: [
        {
          id: "work-mode",
          label: "Work style",
          value: "Remote",
          strength: "required",
        },
      ],
      filters: {
        goal: "find",
        resultTypes: [],
        words: ["civic"],
        locations: [],
        sectors: [],
        workModes: ["remote"],
        employmentTypes: [],
        minimumAnnualPay: null,
        noDegree: false,
        entryLevel: false,
        beginnerFriendly: false,
        excluded: [],
      },
      clarification: null,
      results: [],
      relaxations: [{ id: "work-mode", label: "Remote", count: 3 }],
    };
    const bodies: PublicSearchRequest[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        bodies.push(
          PublicSearchRequestSchema.parse(JSON.parse(String(init?.body))),
        );
        return Response.json(empty);
      }),
    );
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);

    await user.type(
      screen.getByRole("combobox", { name: "Search the Buffalo map" }),
      "remote civic work{Enter}",
    );

    const results = await screen.findByRole("region", {
      name: "Search results",
    });
    expect(
      within(results).getByRole("heading", { name: "No results" }),
    ).toBeVisible();
    expect(within(results).getByText("Save this search")).toBeVisible();
    await user.click(
      within(results).getByRole("button", {
        name: /Without Remote\s*3 results/,
      }),
    );
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]).toMatchObject({ removed: ["work-mode"] });
  });

  it("routes from the map into the rest of Buffalo Projects", async () => {
    const user = userEvent.setup();
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);

    // The site bar carries no cohort or space promotion; Cohorts is a lens.
    expect(
      screen.queryByRole("button", { name: "Our first space" }),
    ).not.toBeInTheDocument();
    // The bar offers the same places as every other page.
    expect(
      within(
        screen.getByRole("navigation", { name: "Main navigation" }),
      ).getByRole("link", { name: "Jobs" }),
    ).toHaveAttribute("href", "/jobs");
    await user.click(screen.getByRole("radio", { name: "Cohorts" }));
    expect(new URLSearchParams(window.location.search).get("cohorts")).toBe(
      "1",
    );
    expect(
      screen.getByRole("heading", { name: /Introducing.*Cohorts/s }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Back to map" }));
    expect(new URLSearchParams(window.location.search).has("cohorts")).toBe(
      false,
    );
    const account = screen.getByRole("button", {
      name: "Your account",
      exact: true,
    });
    await user.click(account);
    expect(
      screen.queryByRole("link", { name: "Your organizations" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Continue with email" }),
    ).toBeVisible();
    await user.keyboard("{Escape}");
    expect(account).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(account).toHaveFocus());
  });

  it("keeps intent in the frame and makes the composer immediately reachable", () => {
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);

    const composer = screen.getByRole("combobox", {
      name: "Search the Buffalo map",
    });
    expect(composer).toHaveAttribute("placeholder", "Search Buffalo");

    fireEvent.keyDown(document, { key: "k", metaKey: true });
    expect(composer).toHaveFocus();
  });
  it("introduces a fresh visit and dismisses it for good", async () => {
    window.localStorage.removeItem(
      "buffalo-projects:new-chapter-introduction:v1",
    );
    const user = userEvent.setup();
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);
    expect(
      await screen.findByRole("region", { name: /A new chapter/ }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Skip" }));
    expect(
      screen.queryByRole("region", { name: /A new chapter/ }),
    ).not.toBeInTheDocument();
    expect(
      window.localStorage.getItem(
        "buffalo-projects:new-chapter-introduction:v1",
      ),
    ).toBe("dismissed");
    expect(
      screen.getByRole("combobox", { name: "Search the Buffalo map" }),
    ).toHaveFocus();
    expect(
      screen.queryByRole("button", { name: "What’s new" }),
    ).not.toBeInTheDocument();
  });

  it("stays out of the way once automatic promotion ends", () => {
    vi.stubEnv("NEXT_PUBLIC_RELEASE_INTRO_UNTIL", "2020-01-01T00:00:00.000Z");
    window.localStorage.removeItem(
      "buffalo-projects:new-chapter-introduction:v1",
    );
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);
    expect(
      screen.queryByRole("region", { name: /A new chapter/ }),
    ).not.toBeInTheDocument();
  });

  it("walks the release from cohorts to keeping what you find", async () => {
    window.localStorage.removeItem(
      "buffalo-projects:new-chapter-introduction:v1",
    );
    const user = userEvent.setup();
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);
    expect(
      await screen.findByRole("region", { name: /A new chapter/ }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Sign up for cohorts" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(
      screen.getByRole("heading", { name: "Keep what you find." }),
    ).toHaveFocus();
    expect(
      screen.getByRole("button", { name: "Continue with email" }),
    ).toBeVisible();
    expect(screen.queryByText(/Coming soon/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show Cohorts" }));
    expect(
      screen.getByRole("button", { name: "Sign up for cohorts" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Show Your account" }));
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(
      screen.queryByRole("region", { name: /A new chapter/ }),
    ).not.toBeInTheDocument();
  });

  it("bypasses introduction for an incoming search", () => {
    window.localStorage.removeItem(
      "buffalo-projects:new-chapter-introduction:v1",
    );
    window.history.replaceState(null, "", "/?q=designer");
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);
    expect(
      screen.queryByRole("region", { name: /A new chapter/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: "Search the Buffalo map" }),
    ).toHaveValue("designer");
  });

  it("opens real discovery details and explains the first save", async () => {
    window.localStorage.removeItem(
      "buffalo-projects:new-chapter-introduction:v1",
    );
    const user = userEvent.setup();
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);
    const intro = await screen.findByRole("region", { name: /A new chapter/ });
    await user.click(within(intro).getByRole("button", { name: "Skip" }));
    await user.click(
      screen.getByRole("button", { name: "Map marker Build night" }),
    );
    await waitFor(() => {
      expect(
        screen.getByRole("link", { name: "Continue to host" }),
      ).toBeVisible();
    });
    await user.click(screen.getByRole("button", { name: "Save for later" }));
    expect(
      screen.getByText("Kept in this browser. Find it in Saved later."),
    ).toHaveAttribute("role", "status");
    expect(
      window.localStorage.getItem("buffalo-projects:public-map:saved:v1"),
    ).toContain("event:1");
  });

  describe("browser saves after sign-in", () => {
    const SAVED_KEY = "buffalo-projects:public-map:saved:v1";

    function stubAccount(
      importResponse: () => Response,
    ): ReturnType<typeof vi.fn> {
      const fetchMock = vi.fn(
        async (_input: RequestInfo | URL, init?: RequestInit) =>
          init?.method === "PUT"
            ? importResponse()
            : Response.json({
                intention: { text: "", projectId: null },
                items: [],
              }),
      );
      vi.stubGlobal("fetch", fetchMock);
      return fetchMock;
    }

    function signInWithBrowserSaves(ids: readonly string[]) {
      window.localStorage.setItem(
        SAVED_KEY,
        JSON.stringify({ version: 1, ids }),
      );
      useAuthStore.setState({
        user: mockUser,
        initialized: true,
        loading: false,
      });
    }

    it("offers an explicit account import and announces its result", async () => {
      const user = userEvent.setup();
      const fetchMock = stubAccount(() =>
        Response.json({
          imported: ["event:1"],
          alreadySaved: [],
          unavailable: [],
        }),
      );
      signInWithBrowserSaves(["event:1"]);
      render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);

      const notice = await screen.findByRole("region", {
        name: "Browser saved items",
      });
      expect(notice).toHaveTextContent("1 saved on this browser");
      expect(
        within(notice).getByRole("button", { name: "Not now" }),
      ).toBeEnabled();
      expect(
        fetchMock.mock.calls.some(([, init]) => init?.method === "PUT"),
      ).toBe(false);

      await user.click(
        within(notice).getByRole("button", { name: "Add to my account" }),
      );

      expect(
        await screen.findByText("1 saved item added to your account."),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("region", { name: "Browser saved items" }),
      ).not.toBeInTheDocument();
      expect(window.localStorage.getItem(SAVED_KEY)).toBeNull();
    });

    it("keeps unavailable browser saves explicit and separate from retryable failures", async () => {
      const user = userEvent.setup();
      let failNextImport = true;
      stubAccount(() => {
        if (failNextImport) {
          failNextImport = false;
          return Response.json({ error: "Unavailable" }, { status: 503 });
        }
        return Response.json({
          imported: [],
          alreadySaved: [],
          unavailable: ["job:gone"],
        });
      });
      signInWithBrowserSaves(["job:gone"]);
      render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);

      const notice = await screen.findByRole("region", {
        name: "Browser saved items",
      });
      await user.click(
        within(notice).getByRole("button", { name: "Add to my account" }),
      );
      expect(
        await within(notice).findByRole("button", { name: "Try again" }),
      ).toBeEnabled();

      await user.click(
        within(notice).getByRole("button", { name: "Try again" }),
      );
      expect(
        await within(notice).findByText(
          /1 saved item cannot be added from the current map/,
        ),
      ).toBeInTheDocument();

      await user.click(
        within(notice).getByRole("button", { name: "Remove from browser" }),
      );
      expect(
        await screen.findByText("1 saved item removed from this browser."),
      ).toBeInTheDocument();
      expect(window.localStorage.getItem(SAVED_KEY)).toBeNull();
    });
  });
});

describe("PublicMapShell opening night", () => {
  const openingNight: PublicMapItem = {
    id: "event:buffalo-projects-opening-20261013",
    kind: "event",
    objectType: "event",
    title: "Buffalo Projects Opening Night",
    organization: "Hosted by Buffalo Projects",
    summary: "An opening celebration.",
    locationLabel: "469 Franklin Street, Buffalo, NY",
    facts: ["2026-10-13 6:00 PM to 9:00 PM"],
    sourceName: "Buffalo Projects",
    sourceUrl: "https://buffaloprojects.com/cohorts/october-13",
    detailPath: "/events/buffalo-projects-opening-20261013",
    image: null,
    markerImage: null,
    date: "2026-10-13",
    freshnessLabel: "Host-published event",
    geometry: {
      coordinates: [-78.8722512, 42.8985499],
      precision: "address",
      label: "469 Franklin Street",
      provider: "openstreetmap-nominatim",
      confidence: 0.98,
      verifiedAt: "2026-08-17",
    },
  };

  it("pins the opening above results with a calendar file and its own label", () => {
    render(
      <PublicMapShell
        field={fieldProjection([...items, openingNight])}
        nowIso="2026-10-06T16:00:00Z"
      />,
    );

    const card = screen.getByRole("article", {
      name: "Opening night at 469 Franklin",
    });
    expect(card).toHaveTextContent("Opening night · In 7 days");
    expect(card).toHaveTextContent("Hosted by Buffalo Projects");
    expect(card).toHaveTextContent("Nothing to prepare.");
    expect(
      within(card).getByRole("link", { name: "Add to calendar" }),
    ).toHaveAttribute("href", "/cohorts/october-13/opening-night.ics");
    expect(within(card).getByRole("link", { name: "Details" })).toHaveAttribute(
      "href",
      "/events/buffalo-projects-opening-20261013",
    );
    expect(screen.getByText("Buffalo Projects event")).toBeInTheDocument();
  });

  it("locates the opening on the map from the card", async () => {
    const user = userEvent.setup();
    render(
      <PublicMapShell
        field={fieldProjection([...items, openingNight])}
        nowIso="2026-10-06T16:00:00Z"
      />,
    );

    await user.click(
      screen.getByRole("button", { name: "Show opening night on the map" }),
    );

    expect(window.location.search).toContain(
      encodeURIComponent("event:buffalo-projects-opening-20261013"),
    );
    window.history.replaceState(null, "", "/");
  });

  it("drops the card once the doors close", () => {
    render(
      <PublicMapShell
        field={fieldProjection([...items, openingNight])}
        nowIso="2026-10-14T01:30:00Z"
      />,
    );

    expect(
      screen.queryByRole("article", { name: "Opening night at 469 Franklin" }),
    ).not.toBeInTheDocument();
  });

  it("answers a shared /jobs?q= link on first load, as asking would", async () => {
    pathname = "/jobs";
    window.history.replaceState(null, "", "/jobs?q=civic");
    const bodies: PublicSearchRequest[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input) !== "/api/map/search") {
          return new Response(null, { status: 204 });
        }
        bodies.push(
          PublicSearchRequestSchema.parse(JSON.parse(String(init?.body))),
        );
        const response: PublicSearchResponse = {
          query: "civic",
          goal: "find",
          layers: ["job"],
          mode: "jev",
          interpretation: "Searching civic",
          criteria: [],
          filters: {
            goal: "find",
            resultTypes: [],
            words: ["civic"],
            locations: [],
            sectors: [],
            workModes: [],
            employmentTypes: [],
            minimumAnnualPay: null,
            noDegree: false,
            entryLevel: false,
            beginnerFriendly: false,
            excluded: [],
          },
          clarification: null,
          results: [
            {
              kind: "organization",
              id: "job:1",
              title: "City studio",
              path: "/organizations/city-studio",
              location: "Buffalo area",
              logo: null,
              score: 80,
              relevance: { score: 0.75, confidence: 0.9 },
              totalOpenings: 4,
              matchingOpenings: 1,
              postings: [],
            },
          ],
          relaxations: [],
        };
        return Response.json(response);
      }),
    );
    render(<PublicMapShell field={fieldProjection(items)} nowIso={nowIso} />);

    await waitFor(() =>
      expect(
        screen.getByRole("region", { name: "Search results" }),
      ).toHaveAttribute("data-state", "ready"),
    );
    expect(await screen.findByText("City studio")).toBeVisible();
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toMatchObject({ query: "civic", layers: ["job"] });
    pathname = "/";
  });
});
