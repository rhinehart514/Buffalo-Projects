import type { PublicMapItem, PublicMapPlacement } from "./types";

import { organizationPath } from "@/lib/pagePaths";
import {
  locatePublicPlace,
  locateJobPlaces,
  locateEventPlace,
} from "@/places/placeResolver";
import { organizationSlugPart } from "@/publicData/organizationIdentity";
import type {
  BuffaloNowEvent as PublicMapEventInput,
  BuffaloNowJob as PublicMapJobInput,
} from "@/queries/buffaloNow";

const NO_ATTRIBUTES: NonNullable<PublicMapJobInput["attributes"]> = {
  workMode: null,
  degree: null,
  seniority: null,
};

export interface PublicMapBuildInput {
  jobs: readonly PublicMapJobInput[];
  events: readonly PublicMapEventInput[];
  sourceIdsByItem?: Map<string, readonly string[]>;
  /**
   * Keep every dated event apart. The map draws one item per `seriesKey`,
   * which for a venue's feed is its whole calendar, so a search over those
   * items could only ever find a venue's next event.
   */
  eachDate?: boolean;
}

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

function geometryRank(job: PublicMapJobInput): number {
  const geometry = locateJobPlaces(job)[0];
  if (geometry?.precision === "address") {
    return 2;
  }
  if (geometry?.precision === "area") {
    return 1;
  }
  return 0;
}

function organizationPlacements(
  jobs: readonly PublicMapJobInput[],
): PublicMapPlacement[] {
  const placements = new Map<string, PublicMapPlacement>();
  for (const job of jobs) {
    if (/\bremote\b|\bonline\b/i.test(job.location ?? "")) {
      continue;
    }
    for (const geometry of locateJobPlaces(job)) {
      const key = [
        geometry.precision,
        geometry.coordinates.join(":"),
        geometry.label,
      ].join(":");
      const existing = placements.get(key);
      placements.set(key, {
        geometry,
        count: (existing?.count ?? 0) + 1,
      });
    }
  }
  return [...placements.values()];
}

function organizationObjectPath(job: PublicMapJobInput): string {
  return organizationPath(
    job.organizationPath?.replace(/^\/organizations\//u, "") ||
      organizationSlugPart(job.employer),
  );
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
  const mapPlacements = organizationPlacements(jobs);
  const hasVerifiedPlace = mapPlacements.some(
    (placement) => placement.geometry.precision === "address",
  );
  const primaryGeometry =
    mapPlacements.length === 1 ? mapPlacements[0]!.geometry : null;
  const openingCount = ordered.length;
  const checkedAt = [...ordered]
    .map((job) => job.checkedAt)
    .sort((left, right) => right.localeCompare(left))[0]!;
  const sources = [
    ...new Map(
      ordered.map((job) => [
        job.sourceId ?? job.sourceName,
        {
          id: job.sourceId ?? job.sourceName,
          name: job.sourceName,
          url: job.sourceUrl,
        },
      ]),
    ).values(),
  ].sort(
    (left, right) =>
      left.name.localeCompare(right.name) || left.id.localeCompare(right.id),
  );
  return {
    id: primary.organizationId,
    kind: "job",
    objectType: "organization",
    layers: hasVerifiedPlace ? ["job", "place"] : ["job"],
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
    sources,
    detailPath: primary.employerPath,
    organizationPath: organizationObjectPath(primary),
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
    mapPlacements,
    // Fresh postings lead; ones posted over 180 days ago follow as "Always hiring".
    openings: [
      ...ordered.filter((job) => !job.alwaysHiring),
      ...ordered.filter((job) => job.alwaysHiring),
    ].map((job) => ({
      id: job.id,
      title: job.title,
      description: job.description ?? null,
      detailPath: job.detailPath,
      sourceUrl: job.applicationUrl ?? job.sourceUrl,
      locationLabel: job.location ?? "Location not published",
      compensation: job.pay,
      deadline: job.deadline,
      freshnessLabel: formatCheckedAt(job.checkedAt),
      openingKind: job.openingKind ?? job.opportunityKind ?? "unknown",
      opportunityKind: job.opportunityKind ?? "unknown",
      sector: job.sector ?? "unknown",
      workMode: job.workMode ?? "unknown",
      employmentType: job.employmentType ?? "unknown",
      annualMinimumPay: job.annualMinimumPay ?? null,
      attributes: job.attributes ?? NO_ATTRIBUTES,
      builderFit: job.builderFit ?? null,
      skills: job.skills ?? [],
      postedAt: job.postedAt ?? null,
      alwaysHiring: job.alwaysHiring ?? false,
    })),
  };
}

/**
 * Organizations are the stable map identity; their current openings are the
 * replaceable records produced by each source refresh.
 */
function collapseJobsByOrganization(
  jobs: readonly PublicMapJobInput[],
  sourceIdsByItem?: Map<string, readonly string[]>,
): PublicMapItem[] {
  const organizations = new Map<string, PublicMapJobInput[]>();
  for (const job of jobs) {
    const identity = job.organizationId;
    const existing = organizations.get(identity);
    if (existing) {
      existing.push(job);
    } else {
      organizations.set(identity, [job]);
    }
  }
  return [...organizations.values()]
    .map((jobs) => {
      const item = buildJobOrganization(jobs);
      sourceIdsByItem?.set(
        item.id,
        jobs.map((job) => job.sourceId),
      );
      return item;
    })
    .sort((left, right) => left.title.localeCompare(right.title));
}

function buildEvent(event: PublicMapEventInput): PublicMapItem {
  const date =
    event.upcomingDate === undefined ? event.startDate : event.upcomingDate;
  const item: PublicMapItem = {
    id: `event:${event.id}`,
    kind: "event",
    objectType: "event",
    title: event.name,
    organization: `Hosted by ${event.host}`,
    summary: `${event.type}. For ${event.audience}.`,
    locationLabel: event.venue,
    facts: [event.dateOrCadence, event.venue],
    sourceName: event.host,
    sourceUrl: event.sourceUrl,
    sources: [{ id: event.sourceId, name: event.host, url: event.sourceUrl }],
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
    date,
    eventTiming: event.timing,
    freshnessLabel: event.isRecurring
      ? "Recurring event"
      : "Host-published event",
    geometry: locateEventPlace(event),
  };
  if (event.topics) {
    item.topics = event.topics;
  }
  if (event.builderFit !== null) {
    // Events carry Jev's 0-3 rubric score; map items share the 0-1 job scale.
    item.builderFit = event.builderFit / 3;
  }
  return item;
}

function eventIdentity(event: PublicMapEventInput): string {
  const identity = event.seriesKey || event.name;
  return identity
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
  sourceIdsByItem?: Map<string, readonly string[]>,
  eachDate?: boolean,
): PublicMapItem[] {
  const eventSeries = new Map<string, PublicMapEventInput[]>();
  const sourceIdsById = new Map<string, string[]>();

  for (const event of events) {
    if (sourceIdsByItem) {
      const sourceIds = sourceIdsById.get(event.id);
      if (sourceIds) {
        sourceIds.push(event.sourceId);
      } else {
        sourceIdsById.set(event.id, [event.sourceId]);
      }
    }
    const identity = (!eachDate && eventIdentity(event)) || event.id;
    const occurrences = eventSeries.get(identity);
    if (occurrences) {
      occurrences.push(event);
    } else {
      eventSeries.set(identity, [event]);
    }
  }

  return [...eventSeries.values()].map((occurrences) => {
    const nextOccurrence = [...occurrences].sort((left, right) => {
      const leftDate =
        left.upcomingDate === undefined ? left.startDate : left.upcomingDate;
      const rightDate =
        right.upcomingDate === undefined ? right.startDate : right.upcomingDate;
      if (leftDate && rightDate) {
        const dateOrder = leftDate.localeCompare(rightDate);
        if (dateOrder !== 0) {
          return dateOrder;
        }
      }
      if (leftDate) {
        return -1;
      }
      if (rightDate) {
        return 1;
      }
      return (
        Number(Boolean(locatePublicPlace(right.venue))) -
          Number(Boolean(locatePublicPlace(left.venue))) ||
        Number(left.isRecurring) - Number(right.isRecurring) ||
        left.id.localeCompare(right.id)
      );
    })[0]!;
    const item = buildEvent(nextOccurrence);
    sourceIdsByItem?.set(item.id, sourceIdsById.get(nextOccurrence.id) ?? []);

    if (occurrences.length < 2) {
      return item;
    }
    const occurrenceDates = [
      ...new Set(
        occurrences.flatMap((occurrence) => {
          const date = occurrence.upcomingDate ?? occurrence.startDate;
          return date ? [date] : [];
        }),
      ),
    ].sort();
    return { ...item, occurrenceDates, freshnessLabel: "Next occurrence" };
  });
}

export function buildPublicMapItems({
  jobs,
  events,
  sourceIdsByItem,
  eachDate,
}: PublicMapBuildInput): PublicMapItem[] {
  return [
    ...collapseEventOccurrences(events, sourceIdsByItem, eachDate),
    ...collapseJobsByOrganization(jobs, sourceIdsByItem),
  ];
}
