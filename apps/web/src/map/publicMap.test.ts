import { describe, expect, it } from "vitest";

import {
  buildPublicMapItems,
  filterPublicMapItems,
  locatePublicPlaces,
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
  it("uses the owned 469 Franklin artwork for its Map place", () => {
    const records = buildPublicMapItems({
      jobs: [],
      events: [],
      today: "2026-08-18",
    });

    expect(
      records
        .filter((record) => record.id === "venue:469-franklin")
        .map((record) => record.markerImage?.src),
    ).toEqual(["/places/469-franklin/mark.png"]);
    expect(
      records.find((record) => record.id === "venue:469-franklin")?.image?.src,
    ).toBe("/places/469-franklin/building.webp");
  });

  it("keeps broad listings spatial and remote listings list-only", () => {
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
    expect(remoteRole?.geometry).toBeNull();
    expect(remoteRole?.locationLabel).toContain("Remote");
  });

  it("does not turn a city-only Peeva listing into an exact address", () => {
    const records = buildPublicMapItems({
      jobs: [
        {
          id: "peeva-role",
          title: "Software engineer",
          employer: "Peeva",
          location: "Buffalo, New York",
          applicationUrl: "https://example.com/peeva-role",
          sourceUrl: "https://example.com/peeva",
          sourceName: "Peeva",
          checkedAt: "2026-08-18T12:00:00Z",
          detailPath: "/jobs/peeva-role",
          employerPath: "/jobs/employer/peeva",
          pay: null,
          deadline: null,
          image: null,
        },
      ],
      events: [],
      today: "2026-08-18",
    });

    const peeva = records.find((record) => record.title === "Peeva");
    expect(peeva?.geometry?.precision).toBe("area");
    expect(peeva?.geometry?.label).toBe("Buffalo area");
  });

  it("does not invent map positions for events without meaningful geography", () => {
    const records = buildPublicMapItems({
      jobs: [],
      today: "2026-08-17",
      events: [
        {
          id: "online-event",
          name: "Online build night",
          host: "Example host",
          venue: "Online",
          audience: "local builders",
          type: "work session",
          dateOrCadence: "2026-08-20",
          startDate: "2026-08-20",
          isRecurring: false,
          status: "upcoming",
          sourceUrl: "https://example.com/online-event",
          detailPath: "/events/online-event",
          imagePath: null,
          imageAlt: null,
          imageSourceUrl: null,
        },
        {
          id: "unlocated-event",
          name: "WNY gathering",
          host: "Example host",
          venue: "Different WNY sponsor locations",
          audience: "local builders",
          type: "meetup",
          dateOrCadence: "2026-08-21",
          startDate: "2026-08-21",
          isRecurring: false,
          status: "upcoming",
          sourceUrl: "https://example.com/unlocated-event",
          detailPath: "/events/unlocated-event",
          imagePath: null,
          imageAlt: null,
          imageSourceUrl: null,
        },
        {
          id: "private-venue-event",
          name: "Workshop with private venue",
          host: "Example host",
          venue: "Buffalo, venue shared with registered participants",
          audience: "local builders",
          type: "workshop",
          dateOrCadence: "2026-08-22",
          startDate: "2026-08-22",
          isRecurring: false,
          status: "upcoming",
          sourceUrl: "https://example.com/private-venue-event",
          detailPath: "/events/private-venue-event",
          imagePath: null,
          imageAlt: null,
          imageSourceUrl: null,
        },
      ],
    });

    const events = records.filter((record) => record.kind === "event");
    expect(events).toHaveLength(3);
    expect(events.every((event) => event.geometry === null)).toBe(true);
    expect(
      buildPublicMapFeatureCollections(events, null).areas.features,
    ).toEqual([]);
  });

  it("maps first-party event venue names and addresses to verified places", () => {
    const shared = {
      host: "Example host",
      audience: "Buffalo",
      type: "event",
      dateOrCadence: "2026-08-20",
      startDate: "2026-08-20",
      isRecurring: false,
      status: "upcoming",
      sourceUrl: "https://example.com/event",
      imagePath: null,
      imageAlt: null,
      imageSourceUrl: null,
    } as const;
    const records = buildPublicMapItems({
      jobs: [],
      today: "2026-08-18",
      events: [
        {
          ...shared,
          id: "library-event",
          name: "Library event",
          venue: "Central Library West Room, 1 Lafayette Square Buffalo",
          detailPath: "/events/library-event",
        },
        {
          ...shared,
          id: "powerhouse-event",
          name: "Powerhouse event",
          venue: "The Powerhouse Buffalo",
          detailPath: "/events/powerhouse-event",
        },
      ],
    });

    expect(
      records
        .filter((record) => record.kind === "event")
        .map((record) => record.geometry?.label),
    ).toEqual(["Buffalo Central Library", "The Powerhouse"]);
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
      layers: ["job", "place"],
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
      filterPublicMapItems(records, { query: "", layers: ["place"] }).map(
        (item) => item.id,
      ),
    ).toContain(organization?.id);
  });

  it("keeps approximate job geography out of Places", () => {
    const records = buildPublicMapItems({
      jobs: [
        {
          id: "regional-role",
          title: "Regional role",
          employer: "Regional employer",
          location: "Buffalo, NY",
          applicationUrl: "https://example.com/jobs/regional",
          sourceUrl: "https://example.com/jobs",
          sourceName: "Regional employer",
          checkedAt: "2026-08-17T12:00:00Z",
          detailPath: "/jobs/regional",
          employerPath: "/jobs/employer/regional-employer",
          pay: null,
          deadline: null,
          image: null,
        },
      ],
      events: [],
      today: "2026-08-17",
    });

    expect(
      filterPublicMapItems(records, { query: "", layers: ["place"] }).map(
        (item) => item.title,
      ),
    ).not.toContain("Regional employer");
  });

  it("shows only verified addresses when an organization is viewed through Places", () => {
    const shared = {
      employer: "Example Works",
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
          id: "studio-role",
          title: "Studio role",
          location: "701 Seneca Street, Buffalo, NY",
          applicationUrl: "https://example.com/jobs/studio",
          detailPath: "/jobs/studio",
        },
        {
          ...shared,
          id: "regional-role",
          title: "Regional role",
          location: "Buffalo, NY",
          applicationUrl: "https://example.com/jobs/regional",
          detailPath: "/jobs/regional",
        },
      ],
      events: [],
      today: "2026-08-17",
    });

    const place = filterPublicMapItems(records, {
      query: "",
      layers: ["place"],
    }).find((item) => item.title === "Example Works");
    expect(place?.mapPlacements).toEqual([
      expect.objectContaining({
        geometry: expect.objectContaining({
          label: "Seneca One",
          precision: "address",
        }),
      }),
    ]);
  });

  it("maps one stable organization at each source-named job geography", () => {
    const shared = {
      employer: "Regional employer",
      sourceUrl: "https://example.com/jobs",
      sourceName: "Regional employer",
      checkedAt: "2026-08-17T12:00:00Z",
      employerPath: "/jobs/employer/regional-employer",
      pay: null,
      deadline: null,
      image: null,
    } as const;
    const records = buildPublicMapItems({
      jobs: [
        {
          ...shared,
          id: "buffalo-role",
          title: "Buffalo role",
          location: "Buffalo, NY",
          applicationUrl: "https://example.com/jobs/buffalo",
          detailPath: "/jobs/buffalo",
        },
        {
          ...shared,
          id: "niagara-role",
          title: "Niagara role",
          location: "Niagara Falls, NY",
          applicationUrl: "https://example.com/jobs/niagara",
          detailPath: "/jobs/niagara",
        },
      ],
      events: [],
      today: "2026-08-17",
    });

    const organization = records.find(
      (record) => record.title === "Regional employer",
    );
    expect(organization?.openings).toHaveLength(2);
    expect(organization).toMatchObject({
      geometry: null,
      mapPlacements: [
        {
          geometry: { label: "Buffalo area", precision: "area" },
          count: 1,
        },
        {
          geometry: { label: "Niagara Falls area", precision: "area" },
          count: 1,
        },
      ],
    });

    const features = buildPublicMapFeatureCollections(
      organization ? [organization] : [],
      organization?.id ?? null,
    ).areas.features;
    expect(features).toHaveLength(2);
    expect(features.map((feature) => feature.properties.id)).toEqual([
      organization?.id,
      organization?.id,
    ]);
    expect(features.every((feature) => feature.properties.selected)).toBe(true);
  });

  it("keeps every supported WNY geography from a multi-location opening", () => {
    const records = buildPublicMapItems({
      jobs: [
        {
          id: "regional-role",
          title: "Regional role",
          employer: "WNY employer",
          location: "Rochester, NY; Buffalo, NY; Batavia, NY 14020",
          applicationUrl: "https://example.com/jobs/regional",
          sourceUrl: "https://example.com/jobs",
          sourceName: "WNY employer",
          checkedAt: "2026-08-17T12:00:00Z",
          detailPath: "/jobs/regional",
          employerPath: "/jobs/employer/wny-employer",
          pay: null,
          deadline: null,
          image: null,
        },
      ],
      events: [],
      today: "2026-08-17",
    });

    expect(
      records.find((record) => record.title === "WNY employer"),
    ).toMatchObject({
      geometry: null,
      mapPlacements: [
        { geometry: { label: "Buffalo area" }, count: 1 },
        { geometry: { label: "Batavia area" }, count: 1 },
      ],
    });
  });

  it("keeps every named area when a source lists several cities in one claim", () => {
    expect(
      locatePublicPlaces(
        "Buffalo, West Seneca, Depew, Hamburg, and Niagara Falls, NY",
      ).map((geometry) => geometry.label),
    ).toEqual([
      "Depew area",
      "Niagara Falls area",
      "West Seneca area",
      "Hamburg area",
      "Buffalo area",
    ]);
  });

  it("maps source-owned campus labels through the verified organization place", () => {
    const shared = {
      employer: "Roswell Park Comprehensive Cancer Center",
      sourceUrl: "https://jobs.roswellpark.org/",
      sourceName: "Roswell Park",
      checkedAt: "2026-08-18T12:00:00Z",
      employerPath: "/jobs/employer/roswell-park",
      pay: null,
      deadline: null,
      image: null,
    } as const;
    const records = buildPublicMapItems({
      jobs: [
        {
          ...shared,
          id: "hospital-role",
          title: "Hospital role",
          location: "Hospital",
          applicationUrl: "https://jobs.roswellpark.org/hospital-role",
          detailPath: "/jobs/hospital-role",
        },
        {
          ...shared,
          id: "amherst-role",
          title: "Amherst role",
          location: "Satellite: Scott Bieler Amherst Center",
          applicationUrl: "https://jobs.roswellpark.org/amherst-role",
          detailPath: "/jobs/amherst-role",
        },
      ],
      events: [],
      today: "2026-08-18",
    });

    expect(
      records.find((record) => record.title.startsWith("Roswell Park")),
    ).toMatchObject({
      geometry: null,
      mapPlacements: [
        { geometry: { label: "Roswell Park Main Campus" }, count: 1 },
        { geometry: { label: "203 Park Club Lane" }, count: 1 },
      ],
    });
  });

  it("resolves current SUNY Erie campus labels to its official addresses", () => {
    const shared = {
      employer: "SUNY Erie Community College",
      sourceUrl: "https://www.ecc.edu/careers",
      sourceName: "SUNY Erie",
      checkedAt: "2026-08-18T12:00:00Z",
      employerPath: "/jobs/employer/suny-erie",
      pay: null,
      deadline: null,
      image: null,
    } as const;
    const records = buildPublicMapItems({
      jobs: [
        {
          ...shared,
          id: "north-role",
          title: "North role",
          location: "North Campus - Williamsville",
          applicationUrl: "https://www.ecc.edu/careers/north",
          detailPath: "/jobs/north",
        },
        {
          ...shared,
          id: "south-role",
          title: "South role",
          location: "South Campus - Orchard Park",
          applicationUrl: "https://www.ecc.edu/careers/south",
          detailPath: "/jobs/south",
        },
      ],
      events: [],
      today: "2026-08-18",
    });

    expect(
      records.find((record) => record.title === "SUNY Erie Community College"),
    ).toMatchObject({
      mapPlacements: [
        { geometry: { label: "SUNY Erie North Campus" }, count: 1 },
        { geometry: { label: "SUNY Erie South Campus" }, count: 1 },
      ],
    });
  });

  it("maps each officially named Ken-Ton school on a shared opening", () => {
    const records = buildPublicMapItems({
      jobs: [
        {
          id: "school-role",
          title: "School role",
          employer: "Kenmore-Town of Tonawanda UFSD",
          location:
            "Holmes Elementary, Kenmore East, and Kenmore Junior/Senior",
          applicationUrl: "https://www.ktufsd.org/jobs/school-role",
          sourceUrl: "https://www.ktufsd.org/jobs",
          sourceName: "Ken-Ton Schools",
          checkedAt: "2026-08-18T12:00:00Z",
          detailPath: "/jobs/school-role",
          employerPath: "/jobs/employer/ken-ton",
          pay: null,
          deadline: null,
          image: null,
        },
      ],
      events: [],
      today: "2026-08-18",
    });

    expect(
      records.find((record) => record.title.startsWith("Kenmore-Town")),
    ).toMatchObject({
      mapPlacements: [
        { geometry: { label: "Holmes Elementary School" }, count: 1 },
        { geometry: { label: "Kenmore East High School" }, count: 1 },
        { geometry: { label: "Kenmore Junior/Senior High School" }, count: 1 },
      ],
    });
  });

  it("adds one planned Open Cohort place without claiming permanence or dates", () => {
    const records = buildPublicMapItems({
      jobs: [],
      events: [],
      today: "2026-08-17",
    });

    expect(records.map((record) => record.kind)).toEqual(["venue"]);
    expect(records[0]?.geometry?.precision).toBe("address");
    expect(records[0]?.date).toBeNull();
    expect(records[0]?.summary).toContain("No dates are announced");
    expect(records[0]?.organization).toBe("Planned first Open Cohort location");
    expect(records[0]?.freshnessLabel).toBe("Planning now");
    expect(records[0]?.detailPath).toBe("/open-cohort");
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

  it("uses source series identity and the next published occurrence", () => {
    const shared = {
      seriesKey: "wnyva-company-presentation-forum",
      host: "WNY Venture Association",
      audience: "founders and investors",
      type: "company presentation forum",
      status: "upcoming",
      sourceUrl: "https://example.com/wnyva",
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
          ...shared,
          id: "wnyva-series",
          name: "WNY Venture Association Company Presentation Forums",
          venue: "UB Center of Excellence and Zoom",
          dateOrCadence: "2026-05-13; 2026-09-16; 2026-11-04",
          startDate: "2026-05-13",
          upcomingDate: "2026-09-16",
          isRecurring: true,
          detailPath: "/events/wnyva-series",
        },
        {
          ...shared,
          id: "wnyva-20260916",
          name: "WNYVA Company Presentation Forum - September 16 2026",
          venue: "701 Ellicott Street Buffalo and Zoom",
          dateOrCadence: "2026-09-16 8:00 AM",
          startDate: "2026-09-16",
          upcomingDate: "2026-09-16",
          detailPath: "/events/wnyva-20260916",
        },
        {
          ...shared,
          id: "wnyva-20261104",
          name: "WNYVA Company Presentation Forum - November 4 2026",
          venue: "701 Ellicott Street Buffalo and Zoom",
          dateOrCadence: "2026-11-04 8:00 AM",
          startDate: "2026-11-04",
          upcomingDate: "2026-11-04",
          detailPath: "/events/wnyva-20261104",
        },
      ],
    });

    const events = records.filter((record) => record.kind === "event");
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      id: "event:wnyva-20260916",
      date: "2026-09-16",
      freshnessLabel: "Next occurrence",
      geometry: expect.objectContaining({
        precision: "address",
        label: "701 Ellicott Street",
      }),
    });
  });

  it("does not publish archived recurring records as current events", () => {
    const records = buildPublicMapItems({
      jobs: [],
      today: "2026-08-17",
      events: [
        {
          id: "archived-awards",
          name: "Archived awards",
          seriesKey: "archived-awards",
          host: "Example host",
          venue: "Buffalo, NY",
          audience: "local founders",
          type: "awards",
          dateOrCadence: "Annual",
          startDate: null,
          upcomingDate: null,
          isRecurring: true,
          status: "recurring archive",
          sourceUrl: "https://example.com/archive",
          detailPath: "/events/archived-awards",
          imagePath: null,
          imageAlt: null,
          imageSourceUrl: null,
        },
      ],
    });

    expect(records.filter((record) => record.kind === "event")).toEqual([]);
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
      layers: ["job", "event", "place"],
      selectedId: null,
    });
    expect(readPublicMapView("/", new URLSearchParams("layers=venue"))).toEqual(
      { query: "", layers: ["place"], selectedId: null },
    );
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
  it("uses verified Census coordinates for source-owned street addresses", () => {
    expect(
      locatePublicPlaces(
        "299 Cayuga Road, Cheektowaga, NY 14225; 3779 Lake Shore Road, Buffalo, NY 14219",
      ),
    ).toEqual([
      {
        coordinates: [-78.744186178681, 42.938209416688],
        precision: "address",
        label: "299 Cayuga Road",
        provider: "us-census-geocoder",
        confidence: 0.98,
        verifiedAt: "2026-08-18",
      },
      {
        coordinates: [-78.851722358356, 42.781081572734],
        precision: "address",
        label: "3779 Lake Shore Road",
        provider: "us-census-geocoder",
        confidence: 0.98,
        verifiedAt: "2026-08-18",
      },
    ]);
  });

  it("keeps districtwide Sanborn work as honest area geography", () => {
    expect(
      locatePublicPlaces("Niagara Wheatfield CSD districtwide, Sanborn, NY"),
    ).toEqual([
      {
        coordinates: [-78.891524302567, 43.143198525288],
        precision: "area",
        label: "Sanborn area",
        provider: "curated-area",
        confidence: 0.72,
        verifiedAt: "2026-08-18",
      },
    ]);
  });

  it("keeps verified addresses actionable and represents a coarse area once", () => {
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
    expect(features.areas.features).toHaveLength(1);
    expect(features.areas.features[0]?.geometry.coordinates).toEqual([
      -78.8784, 42.8864,
    ]);
    expect(features.areas.features[0]?.properties).toMatchObject({
      count: 3,
      jobCount: 3,
      eventCount: 0,
      precision: "area",
      selected: true,
    });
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
