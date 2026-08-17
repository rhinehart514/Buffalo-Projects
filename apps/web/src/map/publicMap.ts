import type {
  PublicMapGeometry,
  PublicMapItem,
  PublicMapLayer,
  PublicMapView,
} from "./types";

import {
  canonicalOrganizationKey,
  jobOrganizationId,
} from "@/organizations/jobOrganizations";

export interface PublicMapJobInput {
  id: string;
  title: string;
  employer: string;
  location: string | null;
  pay: string | null;
  deadline: string | null;
  applicationUrl: string | null;
  sourceUrl: string | null;
  sourceName: string;
  checkedAt: string;
  detailPath: string;
  image: { localPath: string; alt: string; sourceUrl: string } | null;
  markerImage?: { localPath: string; alt: string; sourceUrl: string } | null;
  employerPath: string;
}

export interface PublicMapEventInput {
  id: string;
  name: string;
  host: string;
  venue: string;
  audience: string;
  type: string;
  dateOrCadence: string;
  startDate: string | null;
  isRecurring: boolean;
  status: string;
  sourceUrl: string;
  detailPath: string;
  imagePath: string | null;
  imageAlt: string | null;
  imageSourceUrl: string | null;
}

interface PublicMapBuildInput {
  jobs: readonly PublicMapJobInput[];
  events: readonly PublicMapEventInput[];
  today: string;
}

const ALL_LAYERS: PublicMapLayer[] = ["job", "event", "venue", "cohort"];

const ADDRESS_POINTS: ReadonlyArray<{
  pattern: RegExp;
  label: string;
  coordinates: readonly [number, number];
}> = [
  {
    pattern: /469 franklin/i,
    label: "469 Franklin Street",
    coordinates: [-78.8722512, 42.8985499],
  },
  {
    pattern: /(?:1|one) (?:west )?seneca|seneca one/i,
    label: "Seneca One",
    coordinates: [-78.8759022, 42.8795322],
  },
  {
    pattern: /745 seneca/i,
    label: "Larkin Square",
    coordinates: [-78.8488993, 42.8760413],
  },
  {
    pattern: /431 elmwood/i,
    label: "431 Elmwood Avenue",
    coordinates: [-78.8768953, 42.908777],
  },
  {
    pattern: /2495 main/i,
    label: "Tri-Main Center",
    coordinates: [-78.8423278, 42.9347287],
  },
  {
    pattern: /125 washington/i,
    label: "125 Washington Street",
    coordinates: [-78.8748023, 42.8775048],
  },
  {
    pattern: /701 ellicott/i,
    label: "701 Ellicott Street",
    coordinates: [-78.8676499, 42.8975889],
  },
  {
    pattern: /589 ellicott/i,
    label: "BNMC Pocket Park",
    coordinates: [-78.8680323, 42.8956772],
  },
  {
    pattern: /955 main/i,
    label: "Jacobs School of Medicine",
    coordinates: [-78.8692391, 42.8997187],
  },
  {
    pattern: /40 fountain plaza/i,
    label: "40 Fountain Plaza",
    coordinates: [-78.8742386, 42.8883398],
  },
  {
    pattern: /701 seneca/i,
    label: "701 Seneca Street",
    coordinates: [-78.8517296, 42.8758604],
  },
  {
    pattern: /225 louisiana/i,
    label: "225 Louisiana Street",
    coordinates: [-78.8656254, 42.8677285],
  },
  {
    pattern: /884 main/i,
    label: "884 Main Street",
    coordinates: [-78.8707638, 42.8979912],
  },
  {
    pattern: /742 delaware/i,
    label: "742 Delaware Avenue",
    coordinates: [-78.8730259, 42.9043722],
  },
  {
    pattern: /874 oliver/i,
    label: "874 Oliver Street",
    coordinates: [-78.8846244, 43.0452515],
  },
  {
    pattern: /bnmc innovation center|640 ellicott/i,
    label: "BNMC Innovation Center",
    coordinates: [-78.867482, 42.900071],
  },
  {
    pattern: /jacobs school of medicine/i,
    label: "Jacobs School of Medicine",
    coordinates: [-78.8692391, 42.8997187],
  },
];

const AREA_POINTS: ReadonlyArray<{
  pattern: RegExp;
  label: string;
  coordinates: readonly [number, number];
}> = [
  {
    pattern: /niagara falls/i,
    label: "Niagara Falls area",
    coordinates: [-79.0377, 43.0962],
  },
  {
    pattern: /north tonawanda/i,
    label: "North Tonawanda area",
    coordinates: [-78.864, 43.0387],
  },
  {
    pattern: /east aurora/i,
    label: "East Aurora area",
    coordinates: [-78.6134, 42.7678],
  },
  {
    pattern: /orchard park/i,
    label: "Orchard Park area",
    coordinates: [-78.7439, 42.7676],
  },
  {
    pattern: /williamsville/i,
    label: "Williamsville area",
    coordinates: [-78.7378, 42.9639],
  },
  {
    pattern: /amherst/i,
    label: "Amherst area",
    coordinates: [-78.7998, 42.9784],
  },
  {
    pattern: /cheektowaga/i,
    label: "Cheektowaga area",
    coordinates: [-78.7548, 42.9034],
  },
  {
    pattern: /lockport/i,
    label: "Lockport area",
    coordinates: [-78.6903, 43.1706],
  },
  {
    pattern: /lewist(?:on|own)/i,
    label: "Lewiston area",
    coordinates: [-79.0359, 43.1726],
  },
  {
    pattern: /lancaster/i,
    label: "Lancaster area",
    coordinates: [-78.6703, 42.9006],
  },
  {
    pattern: /west seneca/i,
    label: "West Seneca area",
    coordinates: [-78.7998, 42.8501],
  },
  {
    pattern: /hamburg/i,
    label: "Hamburg area",
    coordinates: [-78.8295, 42.7159],
  },
  {
    pattern: /batavia/i,
    label: "Batavia area",
    coordinates: [-78.1875, 42.9981],
  },
  {
    pattern:
      /ub north campus|capen hall|knox hall|davis hall|o'brian hall|founders plaza/i,
    label: "UB North Campus area",
    coordinates: [-78.789, 43.0008],
  },
  {
    pattern: /ub south campus|harriman hall/i,
    label: "UB South Campus area",
    coordinates: [-78.818, 42.9547],
  },
  {
    pattern: /canisius university/i,
    label: "Canisius University area",
    coordinates: [-78.8511, 42.9251],
  },
  {
    pattern: /buffalo/i,
    label: "Buffalo area",
    coordinates: [-78.8784, 42.8864],
  },
];

const COVERAGE_AREAS = {
  online: {
    coordinates: [-78.817, 42.923] as const,
    label: "Online / remote for Buffalo and WNY",
  },
  regional: {
    coordinates: [-78.927, 42.907] as const,
    label: "Buffalo / WNY coverage area",
  },
};

function formatCheckedAt(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.valueOf())) {
    return "Source checked";
  }
  return `Checked ${new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(parsed)}`;
}

export function locatePublicPlace(
  value: string | null,
): PublicMapGeometry | null {
  if (!value) {
    return null;
  }
  const normalized = value.trim();
  if (!normalized) {
    return null;
  }

  const address = ADDRESS_POINTS.find(({ pattern }) =>
    pattern.test(normalized),
  );
  if (address) {
    return {
      coordinates: address.coordinates,
      precision: "address",
      label: address.label,
      provider: "openstreetmap-nominatim",
      confidence: 0.98,
      verifiedAt: "2026-08-17",
    };
  }

  if (/\bremote\b|\bonline\b/i.test(normalized)) {
    return null;
  }

  const area = AREA_POINTS.find(({ pattern }) => pattern.test(normalized));
  if (!area) {
    return null;
  }
  return {
    coordinates: area.coordinates,
    precision: "area",
    label: area.label,
    provider: "curated-area",
    confidence: 0.72,
    verifiedAt: "2026-08-17",
  };
}

/**
 * Every public listing remains represented on the map without inventing an
 * address. Listings without place-level geometry share an explicitly labeled
 * coverage anchor and keep their source-published location in the inspector.
 */
function locatePublicCoverage(value: string | null): PublicMapGeometry {
  const located = locatePublicPlace(value);
  if (located) {
    return located;
  }

  const coverage = /\bremote\b|\bonline\b/i.test(value ?? "")
    ? COVERAGE_AREAS.online
    : COVERAGE_AREAS.regional;
  return {
    coordinates: coverage.coordinates,
    precision: "area",
    label: coverage.label,
    provider: "curated-area",
    confidence: 0.25,
    verifiedAt: "2026-08-17",
  };
}

function geometryRank(job: PublicMapJobInput): number {
  const geometry = locatePublicPlace(job.location);
  if (geometry?.precision === "address") {
    return 2;
  }
  if (geometry?.precision === "area") {
    return 1;
  }
  return 0;
}

function buildJobOrganization(
  jobs: readonly PublicMapJobInput[],
): PublicMapItem {
  const ordered = [...jobs].sort(
    (left, right) =>
      geometryRank(right) - geometryRank(left) ||
      Number(Boolean(right.markerImage)) - Number(Boolean(left.markerImage)) ||
      left.title.localeCompare(right.title),
  );
  const primary = ordered[0]!;
  const location = primary.location ?? "Location not published";
  const primaryGeometry = locatePublicCoverage(primary.location);
  const openingCount = ordered.length;
  const checkedAt = [...ordered]
    .map((job) => job.checkedAt)
    .sort((left, right) => right.localeCompare(left))[0]!;
  return {
    id: jobOrganizationId(primary.employer),
    kind: "job",
    layers:
      primaryGeometry?.precision === "address" ? ["job", "venue"] : ["job"],
    title: primary.employer,
    organization: `${openingCount.toLocaleString("en-US")} open ${openingCount === 1 ? "role" : "roles"}`,
    summary: `${openingCount.toLocaleString("en-US")} current source-verified ${openingCount === 1 ? "opening" : "openings"}. Applications continue at the organization-owned listing source.`,
    locationLabel: location,
    facts: [
      location,
      `${openingCount.toLocaleString("en-US")} current ${openingCount === 1 ? "opening" : "openings"}`,
    ],
    sourceName: primary.sourceName,
    sourceUrl: null,
    detailPath: primary.employerPath,
    image: primary.image
      ? {
          src: primary.image.localPath,
          alt: primary.image.alt,
          sourceUrl: primary.image.sourceUrl,
        }
      : null,
    markerImage: primary.markerImage
      ? {
          src: primary.markerImage.localPath,
          alt: primary.markerImage.alt,
          sourceUrl: primary.markerImage.sourceUrl,
        }
      : null,
    date: null,
    freshnessLabel: formatCheckedAt(checkedAt),
    geometry: primaryGeometry,
    openings: ordered.map((job) => ({
      id: job.id,
      title: job.title,
      detailPath: job.detailPath,
      sourceUrl: job.applicationUrl ?? job.sourceUrl,
      locationLabel: job.location ?? "Location not published",
      compensation: job.pay,
      deadline: job.deadline,
      freshnessLabel: formatCheckedAt(job.checkedAt),
    })),
  };
}

/**
 * Organizations are the stable map identity; their current openings are the
 * replaceable records produced by each source refresh.
 */
function collapseJobsByOrganization(
  jobs: readonly PublicMapJobInput[],
): PublicMapItem[] {
  const organizations = new Map<string, PublicMapJobInput[]>();
  for (const job of jobs) {
    const identity = canonicalOrganizationKey(job.employer) || job.employer;
    const existing = organizations.get(identity);
    if (existing) {
      existing.push(job);
    } else {
      organizations.set(identity, [job]);
    }
  }
  return [...organizations.values()]
    .map(buildJobOrganization)
    .sort((left, right) => left.title.localeCompare(right.title));
}

function buildEvent(event: PublicMapEventInput): PublicMapItem {
  return {
    id: `event:${event.id}`,
    kind: "event",
    title: event.name,
    organization: `Hosted by ${event.host}`,
    summary: `${event.type}. For ${event.audience}.`,
    locationLabel: event.venue,
    facts: [event.dateOrCadence, event.venue],
    sourceName: event.host,
    sourceUrl: event.sourceUrl,
    detailPath: event.detailPath,
    image:
      event.imagePath && event.imageAlt
        ? {
            src: event.imagePath,
            alt: event.imageAlt,
            sourceUrl: event.imageSourceUrl,
          }
        : null,
    markerImage:
      event.imagePath && event.imageAlt
        ? {
            src: event.imagePath,
            alt: event.imageAlt,
            sourceUrl: event.imageSourceUrl,
          }
        : null,
    date: event.startDate,
    freshnessLabel: event.isRecurring
      ? "Recurring event"
      : "Host-published event",
    geometry: locatePublicCoverage(event.venue),
  };
}

function eventIdentity(event: PublicMapEventInput): string {
  return event.name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * A recurring event is one thing on the map. Dated source records are its
 * occurrences, so the public surface uses the next dated occurrence rather
 * than making every future date compete as a separate result.
 */
function collapseEventOccurrences(
  events: readonly PublicMapEventInput[],
): PublicMapItem[] {
  const eventSeries = new Map<string, PublicMapEventInput[]>();

  for (const event of events) {
    const identity = eventIdentity(event) || event.id;
    const occurrences = eventSeries.get(identity);
    if (occurrences) {
      occurrences.push(event);
    } else {
      eventSeries.set(identity, [event]);
    }
  }

  return [...eventSeries.values()].map((occurrences) => {
    const nextOccurrence = [...occurrences].sort((left, right) => {
      if (left.startDate && right.startDate) {
        return left.startDate.localeCompare(right.startDate);
      }
      if (left.startDate) {
        return -1;
      }
      if (right.startDate) {
        return 1;
      }
      return left.id.localeCompare(right.id);
    })[0]!;
    const item = buildEvent(nextOccurrence);

    return occurrences.length > 1
      ? { ...item, freshnessLabel: "Next occurrence" }
      : item;
  });
}

function permanentVenue(): PublicMapItem {
  return {
    id: "venue:469-franklin",
    kind: "venue",
    title: "469 Franklin Makerspace",
    organization: "Buffalo Projects permanent venue",
    summary: "A permanent place for useful local work, learning, and making.",
    locationLabel: "469 Franklin Street, Buffalo, NY 14202",
    facts: ["469 Franklin Street", "Buffalo, New York"],
    sourceName: "Buffalo Projects",
    sourceUrl: null,
    detailPath: null,
    image: null,
    markerImage: {
      src: "/favicon.svg",
      alt: "Buffalo Projects mark",
      sourceUrl: null,
    },
    date: null,
    freshnessLabel: "Permanent venue",
    geometry: locatePublicPlace("469 Franklin Street Buffalo NY"),
  };
}

function openCohort(): PublicMapItem {
  return {
    id: "cohort:open-cohort",
    kind: "cohort",
    title: "Open Cohort",
    organization: "Buffalo Projects",
    summary:
      "A planned free, in-person room for learning and building with AI. No dates are announced yet.",
    locationLabel: "469 Franklin Makerspace",
    facts: ["Free and in person", "Beginners and unfinished work are welcome"],
    sourceName: "Buffalo Projects",
    sourceUrl: null,
    detailPath: "/?item=cohort%3Aopen-cohort",
    image: null,
    markerImage: {
      src: "/favicon.svg",
      alt: "Buffalo Projects mark",
      sourceUrl: null,
    },
    date: null,
    freshnessLabel: "Planning now",
    geometry: locatePublicPlace("469 Franklin Street Buffalo NY"),
  };
}

export function buildPublicMapItems({
  jobs,
  events,
  today,
}: PublicMapBuildInput): PublicMapItem[] {
  const currentEvents = events.filter(
    (event) =>
      event.isRecurring ||
      (event.startDate !== null && event.startDate >= today),
  );
  return [
    permanentVenue(),
    openCohort(),
    ...collapseEventOccurrences(currentEvents),
    ...collapseJobsByOrganization(jobs),
  ];
}

export function filterPublicMapItems(
  items: readonly PublicMapItem[],
  view: Pick<PublicMapView, "query" | "layers">,
): PublicMapItem[] {
  const layers = new Set(view.layers);
  const query = view.query.trim().toLocaleLowerCase();
  return items.filter((item) => {
    if (!(item.layers ?? [item.kind]).some((layer) => layers.has(layer))) {
      return false;
    }
    if (!query) {
      return true;
    }
    return [
      item.title,
      item.organization,
      item.summary,
      item.locationLabel,
      item.sourceName,
      ...item.facts,
      ...(item.openings?.flatMap((opening) => [
        opening.title,
        opening.locationLabel,
        opening.compensation ?? "",
      ]) ?? []),
    ]
      .join(" ")
      .toLocaleLowerCase()
      .includes(query);
  });
}

function defaultLayers(pathname: string): PublicMapLayer[] {
  if (pathname === "/jobs" || pathname.startsWith("/jobs?")) {
    return ["job"];
  }
  if (pathname === "/events" || pathname.startsWith("/events?")) {
    return ["event"];
  }
  return [...ALL_LAYERS];
}

export function readPublicMapView(
  pathname: string,
  params: URLSearchParams,
): PublicMapView {
  const requestedLayers = params
    .get("layers")
    ?.split(",")
    .filter((layer): layer is PublicMapLayer =>
      ALL_LAYERS.includes(layer as PublicMapLayer),
    );
  return {
    query: (params.get("q") ?? "").slice(0, 120),
    layers: requestedLayers?.length ? requestedLayers : defaultLayers(pathname),
    selectedId: params.get("item"),
  };
}
