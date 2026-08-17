import { describe, expect, it } from "vitest";

import {
  buildPublicMapItems,
  filterPublicMapItems,
  readPublicMapView,
} from "./publicMap";
import { buildPublicMapFeatureCollections } from "./mapGeometry";
import type { PublicMapItem } from "./types";

const items: PublicMapItem[] = [
  {
    id: "job:1",
    kind: "job",
    title: "Civic designer",
    organization: "City studio",
    summary: "A source-owned opening.",
    locationLabel: "Buffalo, NY",
    facts: ["Buffalo, NY", "Pay not published"],
    sourceName: "City studio",
    sourceUrl: "https://example.com/job",
    detailPath: "/jobs/1",
    image: null,
    markerImage: null,
    date: null,
    freshnessLabel: "Checked Aug 12",
    geometry: {
      coordinates: [-78.8784, 42.8864],
      precision: "area",
      label: "Buffalo area",
      provider: "curated-area",
      confidence: 0.72,
      verifiedAt: "2026-08-12",
    },
  },
  {
    id: "event:1",
    kind: "event",
    title: "Build night",
    organization: "Hosted by Makers Buffalo",
    summary: "For local builders.",
    locationLabel: "469 Franklin Street Buffalo",
    facts: ["Aug 20", "469 Franklin Street Buffalo"],
    sourceName: "Makers Buffalo",
    sourceUrl: "https://example.com/event",
    detailPath: "/events/1",
    image: null,
    markerImage: null,
    date: "2026-08-20",
    freshnessLabel: "Source event",
    geometry: {
      coordinates: [-78.8748, 42.8988],
      precision: "address",
      label: "469 Franklin Street",
      provider: "openstreetmap-nominatim",
      confidence: 1,
      verifiedAt: "2026-08-17",
    },
  },
];

describe("public map boundary", () => {
  it("keeps broad and remote listings honestly represented as areas", () => {
    const records = buildPublicMapItems({
      jobs: [
        {
          id: "buffalo-role",
          title: "Civic designer",
          employer: "City studio",
          location: "Buffalo, NY",
          applicationUrl: "https://example.com/buffalo-role",
          sourceUrl: "https://example.com/jobs",
          sourceName: "City studio",
          checkedAt: "2026-08-12T12:00:00Z",
          detailPath: "/jobs/buffalo-role",
          employerPath: "/jobs/employer/city-studio",
          pay: null,
          deadline: null,
          image: null,
        },
        {
          id: "remote-role",
          title: "Remote researcher",
          employer: "Open lab",
          location: "United States - Remote",
          applicationUrl: "https://example.com/remote-role",
          sourceUrl: "https://example.com/jobs",
          sourceName: "Open lab",
          checkedAt: "2026-08-12T12:00:00Z",
          detailPath: "/jobs/remote-role",
          employerPath: "/jobs/employer/open-lab",
          pay: null,
          deadline: null,
          image: null,
        },
      ],
      events: [],
      today: "2026-08-17",
    });

    const buffaloRole = records.find(
      (record) => record.title === "City studio",
    );
    const remoteRole = records.find((record) => record.title === "Open lab");
    expect(buffaloRole?.geometry?.precision).toBe("area");
    expect(remoteRole?.geometry).toMatchObject({
      precision: "area",
      label: "Online / remote for Buffalo and WNY",
      confidence: 0.25,
    });
    expect(remoteRole?.locationLabel).toContain("Remote");
  });

  it("keeps one stable organization with every current opening attached", () => {
    const shared = {
      employer: "Example Works",
      location: "701 Seneca Street, Buffalo, NY",
      sourceUrl: "https://example.com/jobs",
      sourceName: "Example Works",
      checkedAt: "2026-08-17T12:00:00Z",
      employerPath: "/jobs/employer/example-works",
      pay: null,
      deadline: null,
      image: null,
    } as const;
    const records = buildPublicMapItems({
      jobs: [
        {
          ...shared,
          id: "designer",
          title: "Designer",
          applicationUrl: "https://example.com/jobs/designer",
          detailPath: "/jobs/designer",
        },
        {
          ...shared,
          id: "engineer",
          title: "Engineer",
          applicationUrl: "https://example.com/jobs/engineer",
          detailPath: "/jobs/engineer",
        },
      ],
      events: [],
      today: "2026-08-17",
    });

    const organization = records.find(
      (record) => record.title === "Example Works",
    );
    expect(organization).toMatchObject({
      kind: "job",
      layers: ["job", "venue"],
      organization: "2 open roles",
      detailPath: "/jobs/employer/example-works",
    });
    expect(organization?.openings?.map((opening) => opening.title)).toEqual([
      "Designer",
      "Engineer",
    ]);
    expect(
      filterPublicMapItems(records, { query: "engineer", layers: ["job"] }),
    ).toContain(organization);
    expect(
      filterPublicMapItems(records, { query: "", layers: ["venue"] }),
    ).toContain(organization);
  });

  it("adds the permanent venue and planned Open Cohort without claiming dates", () => {
    const records = buildPublicMapItems({
      jobs: [],
      events: [],
      today: "2026-08-17",
    });

    expect(records.map((record) => record.kind)).toEqual(["venue", "cohort"]);
    expect(records[0]?.geometry?.precision).toBe("address");
    expect(records[1]?.date).toBeNull();
    expect(records[1]?.summary).toContain("No dates are announced");
  });

  it("batches repeated event occurrences and shows only the next date", () => {
    const event = {
      name: "Buffalo Open Coffee Club",
      host: "Buffalo Open Coffee Club",
      venue: "Seneca One lobby, 1 Seneca Street Buffalo",
      audience: "founders and builders",
      type: "founder coffee meetup",
      status: "upcoming",
      sourceUrl: "https://example.com/coffee",
      imagePath: null,
      imageAlt: null,
      imageSourceUrl: null,
      isRecurring: false,
    } as const;
    const records = buildPublicMapItems({
      jobs: [],
      today: "2026-08-17",
      events: [
        {
          ...event,
          id: "coffee-series",
          dateOrCadence: "Tuesdays at 7:30 AM",
          startDate: null,
          isRecurring: true,
          detailPath: "/events/coffee-series",
        },
        {
          ...event,
          id: "coffee-20260825",
          dateOrCadence: "2026-08-25 7:30 AM to 9:00 AM",
          startDate: "2026-08-25",
          detailPath: "/events/coffee-20260825",
        },
        {
          ...event,
          id: "coffee-20260818",
          dateOrCadence: "2026-08-18 7:30 AM to 9:00 AM",
          startDate: "2026-08-18",
          detailPath: "/events/coffee-20260818",
        },
      ],
    });

    const events = records.filter((record) => record.kind === "event");
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      id: "event:coffee-20260818",
      date: "2026-08-18",
      detailPath: "/events/coffee-20260818",
      freshnessLabel: "Next occurrence",
      facts: [
        "2026-08-18 7:30 AM to 9:00 AM",
        "Seneca One lobby, 1 Seneca Street Buffalo",
      ],
    });
  });
});

describe("public map query", () => {
  it("filters by layer and ordinary-language text while preserving stable order", () => {
    expect(
      filterPublicMapItems(items, { query: "builder", layers: ["event"] }).map(
        (item) => item.id,
      ),
    ).toEqual(["event:1"]);
  });

  it("reads stable URL state for root, jobs, and events", () => {
    expect(readPublicMapView("/", new URLSearchParams())).toEqual({
      query: "",
      layers: ["job", "event", "venue", "cohort"],
      selectedId: null,
    });
    expect(readPublicMapView("/jobs", new URLSearchParams("q=design"))).toEqual(
      {
        query: "design",
        layers: ["job"],
        selectedId: null,
      },
    );
    expect(
      readPublicMapView("/events", new URLSearchParams("item=event%3A1")),
    ).toEqual({
      query: "",
      layers: ["event"],
      selectedId: "event:1",
    });
  });
});

describe("public map geometry", () => {
  it("keeps verified addresses actionable and aggregates approximate areas honestly", () => {
    const secondAreaItem: PublicMapItem = {
      ...items[0]!,
      id: "job:2",
      title: "Planning researcher",
      openings: [
        {
          id: "opening:1",
          title: "Planner",
          detailPath: "/jobs/planner",
          sourceUrl: "https://example.com/jobs/planner",
          locationLabel: "Buffalo, NY",
          compensation: null,
          deadline: null,
          freshnessLabel: "Checked Aug 12",
        },
        {
          id: "opening:2",
          title: "Researcher",
          detailPath: "/jobs/researcher",
          sourceUrl: "https://example.com/jobs/researcher",
          locationLabel: "Buffalo, NY",
          compensation: null,
          deadline: null,
          freshnessLabel: "Checked Aug 12",
        },
      ],
    };
    const features = buildPublicMapFeatureCollections(
      [...items, secondAreaItem],
      "job:2",
    );

    expect(
      features.opportunities.features.map((feature) => feature.id),
    ).toEqual(["event:1"]);
    expect(features.areas.features).toHaveLength(2);
    expect(
      new Set(
        features.areas.features.map((feature) =>
          feature.geometry.coordinates.join(":"),
        ),
      ).size,
    ).toBe(2);
    expect(
      features.areas.features.map((feature) => feature.properties),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          count: 1,
          jobCount: 1,
          eventCount: 0,
          precision: "area",
          selected: false,
        }),
        expect.objectContaining({
          count: 2,
          jobCount: 2,
          eventCount: 0,
          precision: "area",
          selected: true,
        }),
      ]),
    );
  });

  it("collapses exact co-locations without losing selection or hover state", () => {
    const secondEvent: PublicMapItem = {
      ...items[1]!,
      id: "event:2",
      title: "Community demo night",
      markerImage: {
        src: "/events/community-demo.jpg",
        alt: "Community demo night",
        sourceUrl: "https://example.com/event-image",
      },
    };
    const features = buildPublicMapFeatureCollections(
      [items[1]!, secondEvent],
      "event:2",
      "event:1",
    );

    expect(features.opportunities.features).toHaveLength(1);
    expect(features.opportunities.features[0]?.properties).toMatchObject({
      count: 2,
      selected: true,
      hovered: true,
      precision: "address",
      markerImage: expect.stringMatching(/^bp-marker-/),
    });
  });
});
