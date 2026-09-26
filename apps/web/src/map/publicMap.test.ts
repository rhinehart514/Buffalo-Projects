import {
  filterPublicMapItemOpenings,
  filterPublicMapFieldItems,
  projectPublicMapFieldItem,
} from "./projections";
import { describe, expect, it } from "vitest";

import {
  buildPublicMapItems,
  locatePublicPlaces,
  readPublicMapView,
} from "./publicMap";
import { buildPublicMapFeatureCollections } from "./mapGeometry";
import type { PublicMapItem } from "./types";

import { jobOrganizationId } from "@/organizations/jobOrganizations";
import { placeIdentity } from "@/publicData/identity";

function organizationIdentityFields(name: string) {
  return {
    organizationId: jobOrganizationId(name, "source:test"),
  };
}

const eventEvidenceFields = {
  organizationId: "organization:test-host",
  placeId: null,
  sourceId: "source:test-events",
  checkedAt: "2026-08-17T12:00:00.000Z",
} as const;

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
  it("keeps the planned 469 Franklin place off the Map before launch", () => {
    const records = buildPublicMapItems({
      jobs: [],
      events: [],
    });

    expect(records).toEqual([]);
  });

  it("attributes an Event at 469 without changing it into a Space record", () => {
    const place = placeIdentity("469 Franklin", {
      sourceId: eventEvidenceFields.sourceId,
    });
    const records = buildPublicMapItems({
      jobs: [],
      events: [
        {
          id: "469-build-night",
          name: "Build night",
          host: "Independent host",
          organizationId: "organization:independent-host",
          venue: "469 Franklin",
          placeId: place.id,
          audience: "local builders",
          type: "working event",
          dateOrCadence: "Sep 24",
          startDate: "2026-09-24",
          timing: null,
          isRecurring: false,
          sourceId: eventEvidenceFields.sourceId,
          sourceUrl: "https://example.com/build-night",
          checkedAt: "2026-09-02T12:00:00.000Z",
          detailPath: "/events/469-build-night",
          imagePath: null,
          imageAlt: null,
          imageSourceUrl: null,
        },
      ],
      spacesByPlaceId: new Map([
        [
          place.id,
          {
            slug: "469-franklin",
            name: "469 Franklin",
            status: "planned",
            statusLabel: "Planned Space",
            href: "/spaces/469-franklin",
          },
        ],
      ]),
    });

    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      kind: "event",
      organization: "Hosted by Independent host",
      space: {
        slug: "469-franklin",
        name: "469 Franklin",
        status: "planned",
        href: "/spaces/469-franklin",
      },
    });
  });

  it("keeps broad listings spatial and remote listings list-only", () => {
    const records = buildPublicMapItems({
      jobs: [
        {
          id: "buffalo-role",
          title: "Civic designer",
          employer: "City studio",
          ...organizationIdentityFields("City studio"),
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
          ...organizationIdentityFields("Open lab"),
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
          ...organizationIdentityFields("Peeva"),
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
    });

    const peeva = records.find((record) => record.title === "Peeva");
    expect(peeva?.geometry?.precision).toBe("area");
    expect(peeva?.geometry?.label).toBe("Buffalo area");
  });

  it("does not invent map positions for events without meaningful geography", () => {
    const records = buildPublicMapItems({
      jobs: [],
      events: [
        {
          ...eventEvidenceFields,
          id: "online-event",
          name: "Online build night",
          timing: null,
          host: "Example host",
          venue: "Online",
          audience: "local builders",
          type: "work session",
          dateOrCadence: "2026-08-20",
          startDate: "2026-08-20",
          isRecurring: false,
          sourceUrl: "https://example.com/online-event",
          detailPath: "/events/online-event",
          imagePath: null,
          imageAlt: null,
          imageSourceUrl: null,
        },
        {
          ...eventEvidenceFields,
          id: "unlocated-event",
          name: "WNY gathering",
          timing: null,
          host: "Example host",
          venue: "Different WNY sponsor locations",
          audience: "local builders",
          type: "meetup",
          dateOrCadence: "2026-08-21",
          startDate: "2026-08-21",
          isRecurring: false,
          sourceUrl: "https://example.com/unlocated-event",
          detailPath: "/events/unlocated-event",
          imagePath: null,
          imageAlt: null,
          imageSourceUrl: null,
        },
        {
          ...eventEvidenceFields,
          id: "private-venue-event",
          name: "Workshop with private venue",
          timing: null,
          host: "Example host",
          venue: "Buffalo, venue shared with registered participants",
          audience: "local builders",
          type: "workshop",
          dateOrCadence: "2026-08-22",
          startDate: "2026-08-22",
          isRecurring: false,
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
      ...eventEvidenceFields,
      host: "Example host",
      audience: "Buffalo",
      type: "event",
      dateOrCadence: "2026-08-20",
      startDate: "2026-08-20",
      isRecurring: false,
      sourceUrl: "https://example.com/event",
      imagePath: null,
      imageAlt: null,
      imageSourceUrl: null,
    } as const;
    const records = buildPublicMapItems({
      jobs: [],
      events: [
        {
          ...shared,
          id: "library-event",
          name: "Library event",
          timing: null,
          venue: "Central Library West Room, 1 Lafayette Square Buffalo",
          detailPath: "/events/library-event",
        },
        {
          ...shared,
          id: "powerhouse-event",
          name: "Powerhouse event",
          timing: null,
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
      ...organizationIdentityFields("Example Works"),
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
    });

    const organization = records.find(
      (record) => record.title === "Example Works",
    );
    expect(organization).toMatchObject({
      kind: "job",
      objectType: "organization",
      layers: ["job", "place"],
      organization: "2 open roles",
      detailPath: "/jobs/employer/example-works",
      organizationPath: "/organizations/example-works",
    });
    expect(organization?.openings?.map((opening) => opening.title)).toEqual([
      "Designer",
      "Engineer",
    ]);
    expect(
      filterPublicMapFieldItems(records.map(projectPublicMapFieldItem), {
        query: "engineer",
        layers: ["job"],
      }),
    ).toContainEqual(expect.objectContaining({ id: organization?.id }));
    expect(
      filterPublicMapFieldItems(records.map(projectPublicMapFieldItem), {
        query: "",
        layers: ["place"],
      }).map((item) => item.id),
    ).toContain(organization?.id);
  });

  it("preserves every credited source on an aggregated hiring Organization", () => {
    const organizationId = organizationIdentityFields("Example Works");
    const records = buildPublicMapItems({
      jobs: [
        {
          id: "direct-role",
          title: "Direct role",
          employer: "Example Works",
          ...organizationId,
          location: "Buffalo, NY",
          applicationUrl: "https://example.com/direct-role",
          sourceUrl: "https://example.com/careers",
          sourceName: "Example Works careers",
          sourceId: "source:employer",
          checkedAt: "2026-08-17T12:00:00Z",
          detailPath: "/jobs/direct-role",
          employerPath: "/jobs/employer/example-works",
          pay: null,
          deadline: null,
          image: null,
        },
        {
          id: "board-role",
          title: "Board role",
          employer: "Example Works",
          ...organizationId,
          location: "Buffalo, NY",
          applicationUrl: "https://board.example/jobs/board-role",
          sourceUrl: "https://board.example/jobs",
          sourceName: "Regional board",
          sourceId: "source:board",
          checkedAt: "2026-08-17T12:00:00Z",
          detailPath: "/jobs/board-role",
          employerPath: "/jobs/employer/example-works",
          pay: null,
          deadline: null,
          image: null,
        },
      ],
      events: [],
    });

    expect(records[0]).toMatchObject({
      objectType: "organization",
      sources: [
        {
          id: "source:employer",
          name: "Example Works careers",
          url: "https://example.com/careers",
        },
        {
          id: "source:board",
          name: "Regional board",
          url: "https://board.example/jobs",
        },
      ],
    });
  });

  it("keeps approximate job geography out of Places", () => {
    const records = buildPublicMapItems({
      jobs: [
        {
          id: "regional-role",
          title: "Regional role",
          employer: "Regional employer",
          ...organizationIdentityFields("Regional employer"),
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
    });

    expect(
      filterPublicMapFieldItems(records.map(projectPublicMapFieldItem), {
        query: "",
        layers: ["place"],
      }).map((item) => item.title),
    ).not.toContain("Regional employer");
  });

  it("shows only verified addresses when an organization is viewed through Places", () => {
    const shared = {
      employer: "Example Works",
      ...organizationIdentityFields("Example Works"),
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
    });

    const place = filterPublicMapFieldItems(
      records.map(projectPublicMapFieldItem),
      {
        query: "",
        layers: ["place"],
      },
    ).find((item) => item.title === "Example Works");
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
      ...organizationIdentityFields("Regional employer"),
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
          ...organizationIdentityFields("WNY employer"),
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
      ...organizationIdentityFields("Roswell Park Comprehensive Cancer Center"),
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
    });

    expect(
      records.find((record) => record.title.startsWith("Roswell Park")),
    ).toMatchObject({
      geometry: null,
      mapPlacements: [
        { geometry: { label: "203 Park Club Lane" }, count: 1 },
        { geometry: { label: "Roswell Park Main Campus" }, count: 1 },
      ],
    });
  });

  it("resolves current SUNY Erie campus labels to its official addresses", () => {
    const shared = {
      employer: "SUNY Erie Community College",
      ...organizationIdentityFields("SUNY Erie Community College"),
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
          ...organizationIdentityFields("Kenmore-Town of Tonawanda UFSD"),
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

  it("does not publish a planned Open Cohort place with empty source data", () => {
    const records = buildPublicMapItems({
      jobs: [],
      events: [],
    });

    expect(records).toEqual([]);
  });

  it("batches repeated event occurrences and shows only the next date", () => {
    const event = {
      ...eventEvidenceFields,
      name: "Buffalo Open Coffee Club",
      timing: null,
      host: "Buffalo Open Coffee Club",
      venue: "Seneca One lobby, 1 Seneca Street Buffalo",
      audience: "founders and builders",
      type: "founder coffee meetup",
      sourceUrl: "https://example.com/coffee",
      imagePath: null,
      imageAlt: null,
      imageSourceUrl: null,
      isRecurring: false,
    } as const;
    const records = buildPublicMapItems({
      jobs: [],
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
      ...eventEvidenceFields,
      seriesKey: "wnyva-company-presentation-forum",
      host: "WNY Venture Association",
      audience: "founders and investors",
      type: "company presentation forum",
      sourceUrl: "https://example.com/wnyva",
      imagePath: null,
      imageAlt: null,
      imageSourceUrl: null,
      isRecurring: false,
    } as const;
    const records = buildPublicMapItems({
      jobs: [],
      events: [
        {
          ...shared,
          id: "wnyva-series",
          name: "WNY Venture Association Company Presentation Forums",
          timing: null,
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
          timing: null,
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
          timing: null,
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
});

describe("public map query", () => {
  it("counts and previews employer openings at role granularity", () => {
    const organization: PublicMapItem = {
      id: "organization:moog",
      kind: "job",
      objectType: "organization",
      layers: ["job", "place"],
      title: "Moog",
      organization: "3 open roles",
      summary: "Current source-verified openings.",
      locationLabel: "East Aurora, NY",
      facts: ["East Aurora, NY", "3 open roles"],
      sourceName: "Moog",
      sourceUrl: "https://example.com/moog",
      detailPath: "/jobs/employer/moog",
      organizationPath: "/organizations/moog",
      image: null,
      markerImage: null,
      date: null,
      freshnessLabel: "Checked today",
      geometry: null,
      openings: [
        {
          id: "software-engineering",
          title: "Senior software engineering",
          description: null,
          detailPath: "/jobs/software-engineering",
          sourceUrl: "https://example.com/moog/software-engineering",
          locationLabel: "East Aurora, NY",
          compensation: "$100,000 per year",
          deadline: null,
          freshnessLabel: "Checked today",
          sector: "technology",
          workMode: "onsite",
          employmentType: "full_time",
          annualMinimumPay: 100_000,
        },
        {
          id: "software-quality",
          title: "Software quality analyst",
          description: null,
          detailPath: "/jobs/software-quality",
          sourceUrl: "https://example.com/moog/software-quality",
          locationLabel: "East Aurora, NY",
          compensation: null,
          deadline: null,
          freshnessLabel: "Checked today",
          sector: "technology",
          workMode: "onsite",
          employmentType: "full_time",
          annualMinimumPay: null,
        },
        {
          id: "product-analyst",
          title: "Senior product analyst",
          description: null,
          detailPath: "/jobs/product-analyst",
          sourceUrl: "https://example.com/moog/product-analyst",
          locationLabel: "East Aurora, NY",
          compensation: null,
          deadline: null,
          freshnessLabel: "Checked today",
          sector: "business",
          workMode: "onsite",
          employmentType: "full_time",
          annualMinimumPay: null,
        },
      ],
    };
    const projected = projectPublicMapFieldItem(organization);

    expect(
      filterPublicMapFieldItems([projected], {
        query: "Moog",
        layers: ["job"],
      }),
    ).toEqual([expect.objectContaining({ recordCount: 3 })]);
    expect(
      filterPublicMapFieldItems([projected], {
        query: "moo",
        layers: ["job"],
      }),
    ).toEqual([expect.objectContaining({ recordCount: 3 })]);
    expect(
      filterPublicMapFieldItems([projected], {
        query: "software",
        layers: ["job"],
      }),
    ).toEqual([expect.objectContaining({ recordCount: 2 })]);
    expect(
      filterPublicMapFieldItems([projected], {
        query: "Moog software",
        layers: ["job"],
      }),
    ).toEqual([expect.objectContaining({ recordCount: 2 })]);
    expect(
      filterPublicMapFieldItems([projected], {
        query: "software engineer",
        layers: ["job"],
      }),
    ).toEqual([expect.objectContaining({ recordCount: 1 })]);
    expect(
      filterPublicMapFieldItems([projected], {
        query: "software product",
        layers: ["job"],
      }),
    ).toEqual([]);

    expect(
      filterPublicMapItemOpenings(organization, "Moog").map(
        (opening) => opening.id,
      ),
    ).toEqual(["software-engineering", "software-quality", "product-analyst"]);
    expect(
      filterPublicMapItemOpenings(organization, "Moog software").map(
        (opening) => opening.id,
      ),
    ).toEqual(["software-engineering", "software-quality"]);
    expect(
      filterPublicMapItemOpenings(organization, "software product"),
    ).toEqual([]);

    const namedEmployer = {
      ...organization,
      id: "organization:founders-software",
      title: "Founders Software",
    };
    const namedEmployerProjection = projectPublicMapFieldItem(namedEmployer);
    expect(
      filterPublicMapFieldItems([namedEmployerProjection], {
        query: "software",
        layers: ["job"],
      }),
    ).toEqual([expect.objectContaining({ recordCount: 2 })]);
    expect(
      filterPublicMapFieldItems([namedEmployerProjection], {
        query: "Founders Software",
        layers: ["job"],
      }),
    ).toEqual([expect.objectContaining({ recordCount: 3 })]);
    expect(
      filterPublicMapFieldItems([namedEmployerProjection], {
        query: "Founders",
        layers: ["job"],
      }),
    ).toEqual([expect.objectContaining({ recordCount: 3 })]);
    expect(filterPublicMapItemOpenings(namedEmployer, "Founders")).toHaveLength(
      3,
    );
    expect(filterPublicMapItemOpenings(namedEmployer, "software")).toHaveLength(
      2,
    );
    expect(
      filterPublicMapItemOpenings(namedEmployer, "Founders product"),
    ).toHaveLength(1);
  });

  it("filters by layer and ordinary-language text while preserving stable order", () => {
    expect(
      filterPublicMapFieldItems(items.map(projectPublicMapFieldItem), {
        query: "builder",
        layers: ["event"],
      }).map((item) => item.id),
    ).toEqual(["event:1"]);
  });

  it("keeps filtered role counts aligned with each organization geography", () => {
    const shared = {
      employer: "Regional employer",
      ...organizationIdentityFields("Regional employer"),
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
          id: "software-role",
          title: "Software engineer",
          location: "Buffalo, NY",
          applicationUrl: "https://example.com/jobs/software",
          detailPath: "/jobs/software",
        },
        {
          ...shared,
          id: "product-role",
          title: "Product analyst",
          location: "Niagara Falls, NY",
          applicationUrl: "https://example.com/jobs/product",
          detailPath: "/jobs/product",
        },
      ],
      events: [],
    });
    const organization = records.find(
      (record) => record.title === "Regional employer",
    );
    if (!organization) {
      throw new Error("Expected organization aggregate");
    }
    const projected = projectPublicMapFieldItem(organization);
    const filtered = filterPublicMapFieldItems([projected], {
      query: "software",
      layers: ["job"],
    });
    expect(filtered).toHaveLength(1);
    expect(filtered[0]).toMatchObject({
      recordCount: 1,
      mapPlacements: [
        {
          geometry: { label: "Buffalo area" },
          count: 1,
          openingIndexes: [1],
        },
      ],
    });

    const features = buildPublicMapFeatureCollections(filtered, null).areas
      .features;
    expect(features).toHaveLength(1);
    expect(features[0]?.properties).toMatchObject({
      count: 1,
      jobCount: 1,
      locationLabel: "Buffalo area",
    });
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
