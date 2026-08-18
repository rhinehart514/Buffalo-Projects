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
      onSelect,
    }: {
      items: readonly PublicMapItem[];
      hoveredId: string | null;
      onSelect: (id: string) => void;
    }) {
      return (
        <div aria-label="Map stub" data-hovered-id={hoveredId ?? undefined}>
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

describe("PublicMapShell", () => {
  beforeEach(() => {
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
    render(
      <PublicMapShell items={items} cohortInterest={<p>Interest form</p>} />,
    );

    const eventRow = document.querySelector<HTMLButtonElement>(
      '[data-map-item-id="event:1"]',
    );
    expect(eventRow).not.toBeNull();
    if (!eventRow) {
      throw new Error("Event result row was not rendered");
    }
    await user.click(eventRow);

    expect(
      screen.queryByRole("complementary", { name: "Build night details" }),
    ).not.toBeInTheDocument();
    expect(eventRow).toHaveAttribute("aria-current", "true");
    expect(window.location.search).toContain("item=event%3A1");

    await user.click(eventRow);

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
    render(
      <PublicMapShell items={items} cohortInterest={<p>Interest form</p>} />,
    );

    await user.click(
      screen.getByRole("button", { name: "Map marker Civic designer" }),
    );
    expect(
      screen.queryByRole("heading", { name: "Civic designer" }),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Map marker Civic designer" }),
    );

    expect(
      screen.getByRole("heading", { name: "Civic designer" }),
    ).toBeInTheDocument();
    expect(window.location.search).toContain("item=job%3A1");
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
        items={[regionalEmployer]}
        cohortInterest={<p>Interest form</p>}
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
      screen.getByText("2 mapped job geographies", { selector: "strong" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Source-linked locations/)).toBeInTheDocument();
    expect(
      screen.queryByText("No map position published"),
    ).not.toBeInTheDocument();
  });

  it("dismisses the inspector with Escape and restores focus", async () => {
    const user = userEvent.setup();
    render(
      <PublicMapShell items={items} cohortInterest={<p>Interest form</p>} />,
    );
    const eventRow = document.querySelector<HTMLButtonElement>(
      '[data-map-item-id="event:1"]',
    );
    if (!eventRow) {
      throw new Error("Event result row was not rendered");
    }

    await user.click(eventRow);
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
    render(
      <PublicMapShell
        items={[...items, secondEvent]}
        cohortInterest={<p>Interest form</p>}
      />,
    );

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
    render(
      <PublicMapShell
        items={areaItems}
        cohortInterest={<p>Interest form</p>}
      />,
    );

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
    render(
      <PublicMapShell items={items} cohortInterest={<p>Interest form</p>} />,
    );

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
    render(
      <PublicMapShell items={items} cohortInterest={<p>Interest form</p>} />,
    );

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
    expect(
      screen.getByRole("button", { name: "Hide Jobs" }),
    ).not.toHaveAttribute("aria-disabled");
    expect(screen.getByRole("button", { name: "Hide Events" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
