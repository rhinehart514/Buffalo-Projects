"use client";

import {
  ArrowRight,
  ArrowSquareOut,
  ArrowUp,
  BookmarkSimple,
  Briefcase,
  Buildings,
  CalendarDots,
  CaretLeft,
  CaretRight,
  Check,
  Compass,
  Info,
  MapPin,
  MapTrifold,
  Sparkle,
  X,
} from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { FormEvent } from "react";
import type { RefObject } from "react";

import {
  eventTimePresentation,
  groupEventResults,
  matchesEventTimeScope,
  type EventTimePresentation,
  type EventTimeScope,
} from "./eventPresentation";
import {
  filterPublicMapItems,
  publicMapItemLayers,
  readPublicMapView,
} from "./publicMap";
import styles from "./PublicMapShell.module.css";
import {
  type PublicSearchMatch,
  type PublicSearchResponse,
} from "./publicSearch";
import type { PublicMapBounds, PublicMapItem, PublicMapLayer } from "./types";
import { usePublicMapSearch } from "./usePublicMapSearch";
import { useSavedMapItems } from "./useSavedMapItems";

import {
  Field,
  Frame,
  Inspector as SystemInspector,
  Rail,
} from "@/components/composition/SystemComposition";
import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { RegistryButton } from "@/components/ui/registry-button";

const PublicMapCanvas = dynamic(
  () => import("./PublicMapCanvas").then((module) => module.PublicMapCanvas),
  { ssr: false },
);

const LAYERS: ReadonlyArray<{
  id: PublicMapLayer;
  label: string;
  icon: typeof Briefcase;
}> = [
  { id: "job", label: "Jobs", icon: Briefcase },
  { id: "event", label: "Events", icon: CalendarDots },
  { id: "place", label: "Places", icon: Buildings },
];

const EVENT_TIME_SCOPES: ReadonlyArray<{
  id: EventTimeScope;
  label: string;
}> = [
  { id: "upcoming", label: "Upcoming" },
  { id: "now", label: "Now" },
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
];

function itemMapGeometries(item: PublicMapItem) {
  if (item.mapPlacements?.length) {
    return item.mapPlacements.map((placement) => placement.geometry);
  }
  return item.geometry ? [item.geometry] : [];
}

function mapSectionKey(item: PublicMapItem): string {
  const geometries = itemMapGeometries(item);
  if (geometries.length !== 1) {
    return item.id;
  }
  const geometry = geometries[0]!;
  const [longitude, latitude] = geometry.coordinates;
  return geometry.precision === "area"
    ? `area:${longitude.toFixed(5)}:${latitude.toFixed(5)}:${geometry.label}`
    : `address:${longitude.toFixed(5)}:${latitude.toFixed(5)}`;
}

function shuffledIds(items: readonly PublicMapItem[]): string[] {
  const ids = items.map((item) => item.id);
  for (let index = ids.length - 1; index > 0; index -= 1) {
    const random = new Uint32Array(1);
    window.crypto.getRandomValues(random);
    const swapIndex = (random[0] ?? 0) % (index + 1);
    [ids[index], ids[swapIndex]] = [ids[swapIndex]!, ids[index]!];
  }
  return ids;
}

function kindLabel(kind: PublicMapItem["kind"]): string {
  if (kind === "job") {
    return "Job";
  }
  if (kind === "event") {
    return "External event";
  }
  if (kind === "venue") {
    return "Planned place";
  }
  return "Place";
}

function itemKindLabel(item: PublicMapItem): string {
  return item.kind === "job" && item.openings ? "Hiring" : kindLabel(item.kind);
}

function formatInspectorFact(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:\s+(.+))?$/.exec(value);
  if (!match) {
    return value;
  }

  const [, year, month, day, time] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  const formattedDate = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
  return time ? `${formattedDate} · ${time}` : formattedDate;
}

function sentenceCase(value: string): string {
  return value.length === 0
    ? value
    : `${value[0]?.toUpperCase()}${value.slice(1)}`;
}

function emptyCopy(layers: readonly PublicMapLayer[]): string {
  if (layers.length === 1 && layers[0] === "job") {
    return "No openings match this search.";
  }
  if (layers.length === 1 && layers[0] === "event") {
    return "No events match this search.";
  }
  return "Nothing on the map matches this search yet.";
}

function eventScopeEmptyCopy(scope: EventTimeScope) {
  switch (scope) {
    case "now":
      return {
        title: "Nothing is happening right now.",
        detail: "Try Today or Upcoming to see what starts next.",
      };
    case "today":
      return {
        title: "No timed events remain today.",
        detail: "Try Upcoming to see the next published events.",
      };
    case "week":
      return {
        title: "No events are published for the next seven days.",
        detail: "Try Upcoming to see later dates and recurring events.",
      };
    case "upcoming":
      return {
        title: "No upcoming events match this search.",
        detail: "Try a broader phrase or clear the search.",
      };
  }
}

function resultsHeading(layers: readonly PublicMapLayer[]): string {
  if (layers.length === 1 && layers[0] === "job") {
    return "Buffalo is hiring";
  }
  if (layers.length === 1 && layers[0] === "event") {
    return "What’s happening";
  }
  return "Buffalo right now";
}

function openCohortPath(query: string): string {
  const description = query.trim().slice(0, 240);
  if (!description) {
    return "/open-cohort";
  }
  const params = new URLSearchParams({ from: "map", q: description });
  return `/open-cohort?${params.toString()}#interest`;
}

function askResponseCopy(
  status: "idle" | "searching" | "ready" | "error",
  response: PublicSearchResponse | null,
): string {
  if (status === "searching") {
    return "Looking across the published jobs, events, and places on this map…";
  }
  if (status === "error") {
    return "The AI interpretation is unavailable, so these are the strongest local matches.";
  }
  if (!response) {
    return "Ask about a job, event, place, or something you want to start. Results stay tied to their published sources.";
  }
  if (!response.matches.length) {
    return response.goal === "make"
      ? "The map can find possible support, but it cannot make this for you."
      : "Nothing strong matches yet. Try a more specific follow-up.";
  }
  const interpretation = response.interpretation.trim().replace(/[.!?]+$/, "");
  return `${interpretation}. Open a source before acting.`;
}

function AskResultRow({
  item,
  rank,
  match,
  active,
  href,
  onSelect,
  onHover,
}: {
  item: PublicMapItem;
  rank: number;
  match?: PublicSearchMatch;
  active: boolean;
  href: string | null;
  onSelect: () => void;
  onHover: (hovered: boolean) => void;
}) {
  const detail = match?.why[0] ?? item.organization;
  return (
    <li className={styles["askResult"]} data-active={active || undefined}>
      <button
        type="button"
        className={styles["askResultSelect"]}
        onClick={onSelect}
        onPointerEnter={() => onHover(true)}
        onPointerLeave={() => onHover(false)}
        onFocus={() => onHover(true)}
        onBlur={() => onHover(false)}
        aria-current={active ? "true" : undefined}
        data-map-item-id={item.id}
      >
        <span className={styles["askResultRank"]} aria-hidden="true">
          {rank}
        </span>
        <span className={styles["askResultCopy"]}>
          <strong>{item.title}</strong>
          <span>{detail}</span>
        </span>
      </button>
      {href ? (
        <Link
          href={href}
          target={href.startsWith("http") ? "_blank" : undefined}
          rel={href.startsWith("http") ? "noreferrer" : undefined}
          className={styles["askResultSource"]}
          aria-label={`Open the source for ${item.title}`}
          title="Open source"
        >
          <ArrowSquareOut aria-hidden />
        </Link>
      ) : null}
    </li>
  );
}

function canonicalMapPath(layers: readonly PublicMapLayer[]): string {
  if (layers.length === 1 && layers[0] === "job") {
    return "/jobs";
  }
  if (layers.length === 1 && layers[0] === "event") {
    return "/events";
  }
  return "/";
}

function isInsideBounds(
  item: PublicMapItem,
  bounds: PublicMapBounds | null,
): boolean {
  if (!bounds) {
    return true;
  }
  const geometries = itemMapGeometries(item);
  if (!geometries.length) {
    return true;
  }
  return geometries.some(
    ({ coordinates: [longitude, latitude] }) =>
      longitude >= bounds.west &&
      longitude <= bounds.east &&
      latitude >= bounds.south &&
      latitude <= bounds.north,
  );
}

function prioritizeNearbyItems(
  items: readonly PublicMapItem[],
): PublicMapItem[] {
  const rank = (item: PublicMapItem): number => {
    const hasAddress = itemMapGeometries(item).some(
      (geometry) => geometry.precision === "address",
    );
    if (item.kind === "venue") {
      return 0;
    }
    if (item.kind === "job" && hasAddress) {
      return 1;
    }
    if (item.kind === "event" && hasAddress) {
      return 2;
    }
    if (item.kind === "job") {
      return 3;
    }
    if (item.kind === "event") {
      return 4;
    }
    return 5;
  };
  return items
    .map((item, index) => ({ item, index, rank: rank(item) }))
    .sort((left, right) => left.rank - right.rank || left.index - right.index)
    .map(({ item }) => item);
}

function ResultRow({
  item,
  timePresentation,
  searchMatch,
  active,
  saved,
  hovered,
  onSelect,
  onSave,
  onHover,
}: {
  item: PublicMapItem;
  timePresentation: EventTimePresentation | null;
  searchMatch?: PublicSearchMatch;
  active: boolean;
  saved: boolean;
  hovered: boolean;
  onSelect: () => void;
  onSave: () => void;
  onHover: (hovered: boolean) => void;
}) {
  const geometries = itemMapGeometries(item);
  const hasAddress = geometries.some(
    (geometry) => geometry.precision === "address",
  );
  const hasOnlyAreaGeography =
    geometries.length > 0 &&
    geometries.every((geometry) => geometry.precision === "area");
  const Icon =
    item.kind === "job"
      ? Briefcase
      : item.kind === "event"
        ? CalendarDots
        : item.kind === "venue"
          ? Buildings
          : Sparkle;

  return (
    <li
      className={styles["resultItem"]}
      data-active={active || undefined}
      data-hovered={hovered || undefined}
    >
      <button
        type="button"
        className={styles["resultSelect"]}
        onClick={onSelect}
        onPointerEnter={() => onHover(true)}
        onPointerLeave={() => onHover(false)}
        onFocus={() => onHover(true)}
        onBlur={() => onHover(false)}
        data-map-item-id={item.id}
        aria-current={active ? "true" : undefined}
      >
        <span
          className={styles["resultIdentity"]}
          data-kind={item.kind}
          data-active={active || undefined}
          aria-hidden="true"
        >
          {item.markerImage ? (
            <Image
              src={item.markerImage.src}
              alt=""
              width={42}
              height={42}
              sizes="42px"
            />
          ) : (
            <Icon weight="regular" />
          )}
          <span className={styles["resultIdentitySignal"]} />
        </span>
        <span className={styles["resultCopy"]}>
          <span className={styles["resultKind"]}>{itemKindLabel(item)}</span>
          <strong>{item.title}</strong>
          {timePresentation ? (
            <span
              className={styles["resultTime"]}
              data-state={timePresentation.state}
            >
              {timePresentation.exactLabel}
              {timePresentation.relativeLabel ? (
                <small>{timePresentation.relativeLabel}</small>
              ) : null}
            </span>
          ) : null}
          <span>{item.organization}</span>
          <span className={styles["resultLocation"]}>
            <MapPin aria-hidden weight={hasAddress ? "fill" : "light"} />
            {item.locationLabel}
            {hasOnlyAreaGeography ? <small>Approximate</small> : null}
          </span>
          {searchMatch?.why[0] ? (
            <span className={styles["resultReason"]}>
              <Check aria-hidden weight="bold" /> {searchMatch.why[0]}
            </span>
          ) : null}
        </span>
      </button>
      <button
        type="button"
        className={styles["saveIcon"]}
        aria-label={
          saved ? `Remove ${item.title} from saved` : `Save ${item.title}`
        }
        title={saved ? "Remove from saved" : "Save locally"}
        onClick={onSave}
      >
        <BookmarkSimple aria-hidden weight={saved ? "fill" : "regular"} />
      </button>
    </li>
  );
}

function Inspector({
  item,
  groupPosition,
  groupCount,
  onPrevious,
  onNext,
  saved,
  onSave,
  onClose,
  cohortHref,
  inspectorRef,
}: {
  item: PublicMapItem;
  groupPosition: number;
  groupCount: number;
  onPrevious: () => void;
  onNext: () => void;
  saved: boolean;
  onSave: () => void;
  onClose: () => void;
  cohortHref: string;
  inspectorRef: RefObject<HTMLElement | null>;
}) {
  const geometries = itemMapGeometries(item);
  const placementCount = geometries.length;
  const primaryGeometry = geometries[0] ?? null;
  const precision =
    placementCount > 1
      ? "Source-linked locations"
      : primaryGeometry
        ? primaryGeometry.precision === "address"
          ? "Verified address"
          : "Approximate area"
        : "No map position published";
  const primaryFact =
    (item.kind === "job" ? item.facts[1] : item.facts[0]) ?? item.locationLabel;
  const locationName =
    placementCount > 1
      ? `${placementCount} mapped ${item.kind === "job" ? "job geographies" : "locations"}`
      : (primaryGeometry?.label ?? item.locationLabel);
  const locationDetails = (
    <>
      <MapPin
        aria-hidden
        weight={primaryGeometry?.precision === "address" ? "regular" : "light"}
      />
      <span>
        <strong>{locationName}</strong>
        <small>
          {precision} <span aria-hidden>·</span> {item.sourceName}
        </small>
      </span>
      {item.detailPath && !item.openings ? <ArrowRight aria-hidden /> : null}
    </>
  );
  return (
    <SystemInspector
      ref={inspectorRef}
      className={styles["inspector"]}
      data-bp-map-inspector
      aria-label={`${item.title} details`}
      tabIndex={-1}
    >
      <div className={styles["inspectorTopline"]}>
        <span>
          {itemKindLabel(item)}
          {groupCount > 1 ? (
            <small>
              {groupPosition + 1} of {groupCount} here
              {groupCount <= 8 ? (
                <span className={styles["groupProgress"]} aria-hidden="true">
                  {Array.from({ length: groupCount }, (_, index) => (
                    <i key={index} data-active={index === groupPosition} />
                  ))}
                </span>
              ) : null}
            </small>
          ) : null}
        </span>
        <div className={styles["inspectorNavigation"]}>
          {groupCount > 1 ? (
            <>
              <button
                type="button"
                onClick={onPrevious}
                aria-label="Show previous result at this location"
                title="Previous result"
              >
                <CaretLeft aria-hidden />
              </button>
              <button
                type="button"
                onClick={onNext}
                aria-label="Show next result at this location"
                title="Next result"
              >
                <CaretRight aria-hidden />
              </button>
            </>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            title="Close details"
          >
            <X aria-hidden />
          </button>
        </div>
      </div>

      {item.image ? (
        <div
          className={styles["inspectorImage"]}
          data-bp-inspector-media
          data-kind={item.kind}
        >
          <Image src={item.image.src} alt={item.image.alt} fill sizes="360px" />
        </div>
      ) : (
        <div
          className={styles["inspectorSignal"]}
          data-bp-inspector-media
          aria-hidden="true"
        >
          {item.markerImage ? (
            <Image
              src={item.markerImage.src}
              alt=""
              width={64}
              height={64}
              sizes="64px"
            />
          ) : null}
          <span>
            {item.kind === "job"
              ? "WORK"
              : item.kind === "event"
                ? "MEET"
                : item.kind === "venue"
                  ? "469"
                  : "MAKE"}
          </span>
          {item.kind === "venue" ? <small>Franklin Street</small> : null}
        </div>
      )}

      <div className={styles["inspectorBody"]}>
        <h2>{item.title}</h2>
        <p className={styles["inspectorMeta"]}>
          <span>{formatInspectorFact(primaryFact)}</span>
          <span aria-hidden>·</span>
          <span>{item.freshnessLabel}</span>
        </p>
        <p className={styles["summary"]}>{sentenceCase(item.summary)}</p>

        {item.detailPath && !item.openings ? (
          <Link
            href={item.detailPath}
            className={styles["locationDisclosure"]}
            aria-label={`View verified details for ${item.title}`}
          >
            {locationDetails}
          </Link>
        ) : (
          <div className={styles["locationDisclosure"]}>{locationDetails}</div>
        )}

        {item.kind === "job" && item.openings ? (
          <section
            className={styles["openingPreview"]}
            aria-label="Current openings"
          >
            <div className={styles["openingPreviewHeading"]}>
              <strong>Current openings</strong>
              <span>{item.openings.length.toLocaleString("en-US")}</span>
            </div>
            <ul>
              {item.openings.map((opening) => (
                <li key={opening.id}>
                  <Link href={opening.detailPath}>
                    <span>
                      <strong>{opening.title}</strong>
                      <small>{opening.locationLabel}</small>
                    </span>
                    <ArrowRight aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
            {item.detailPath && item.openings.length > 4 ? (
              <Link
                href={item.detailPath}
                className={styles["allOpeningsLink"]}
              >
                Open the full company jobs page
                <ArrowRight aria-hidden />
              </Link>
            ) : null}
          </section>
        ) : null}

        <div className={styles["inspectorActions"]}>
          {item.kind === "venue" ? (
            <Link href={cohortHref} className={styles["primaryAction"]}>
              <span>
                {cohortHref.includes("from=map")
                  ? "Bring this to Open Cohort"
                  : "See the planned Open Cohort"}
              </span>
              <ArrowRight aria-hidden />
            </Link>
          ) : null}
          {item.sourceUrl ? (
            <a
              href={item.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className={styles["primaryAction"]}
            >
              <span>
                {item.kind === "job" ? "Apply at source" : "Continue to host"}
              </span>
              <ArrowSquareOut aria-hidden />
            </a>
          ) : null}
        </div>

        <button type="button" className={styles["saveAction"]} onClick={onSave}>
          {saved ? <Check aria-hidden /> : <BookmarkSimple aria-hidden />}
          {saved ? "Saved for later" : "Save for later"}
        </button>
      </div>
    </SystemInspector>
  );
}

export function PublicMapShell({
  items,
  nowIso = new Date().toISOString(),
}: {
  items: readonly PublicMapItem[];
  nowIso?: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [hydrated, setHydrated] = useState(false);
  const initialView = useMemo(
    () =>
      readPublicMapView(pathname, new URLSearchParams(searchParams.toString())),
    [pathname, searchParams],
  );
  const [query, setQuery] = useState(initialView.query);
  const [askDraft, setAskDraft] = useState("");
  const [askOpen, setAskOpen] = useState(Boolean(initialView.query));
  const [askTurns, setAskTurns] = useState<PublicSearchResponse[]>([]);
  const deferredQuery = useDeferredValue(query);
  const [layers, setLayers] = useState<PublicMapLayer[]>(initialView.layers);
  const [eventTimeScope, setEventTimeScope] =
    useState<EventTimeScope>("upcoming");
  const [now, setNow] = useState(() => new Date(nowIso));
  const [selectedId, setSelectedId] = useState<string | null>(
    initialView.selectedId,
  );
  const [detailsOpen, setDetailsOpen] = useState(
    Boolean(initialView.selectedId),
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [viewportBounds, setViewportBounds] = useState<PublicMapBounds | null>(
    null,
  );
  const [mapState, setMapState] = useState<"loading" | "ready" | "unavailable">(
    "loading",
  );
  const [randomOrder, setRandomOrder] = useState<ReadonlyMap<string, number>>(
    new Map(),
  );
  const inspectorRef = useRef<HTMLElement>(null);
  const selectionOriginRef = useRef<HTMLElement | null>(null);
  const { saved, toggle: toggleSaved } = useSavedMapItems();
  const {
    state: searchState,
    search: runSearch,
    reset: resetSearch,
  } = usePublicMapSearch(items, initialView.query, initialView.layers);
  const handleMapReady = useCallback(() => setMapState("ready"), []);
  const handleMapUnavailable = useCallback(
    () => setMapState("unavailable"),
    [],
  );

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    setRandomOrder(new Map(shuffledIds(items).map((id, index) => [id, index])));
  }, [items]);

  useEffect(() => {
    if (selectedId === initialView.selectedId) {
      return;
    }
    setSelectedId(initialView.selectedId);
    setDetailsOpen(Boolean(initialView.selectedId));
  }, [initialView.selectedId, selectedId]);

  const activeSearchResponse =
    searchState.response?.query === deferredQuery.trim() &&
    searchState.response.layers.join(",") === layers.join(",")
      ? searchState.response
      : null;

  useEffect(() => {
    if (
      !activeSearchResponse ||
      (searchState.status !== "ready" && searchState.status !== "error")
    ) {
      return;
    }
    setAskTurns((current) => {
      const previous = current.at(-1);
      const next =
        previous?.query === activeSearchResponse.query
          ? [...current.slice(0, -1), activeSearchResponse]
          : [...current, activeSearchResponse];
      return next.slice(-4);
    });
  }, [activeSearchResponse, searchState.status]);
  const offerOpenCohort = Boolean(activeSearchResponse?.goal === "make");
  const mapCohortHref = openCohortPath(activeSearchResponse?.query ?? query);
  const searchMatches = useMemo(
    () =>
      new Map(
        (activeSearchResponse?.matches ?? []).map((match) => [match.id, match]),
      ),
    [activeSearchResponse],
  );
  const matchedItems = useMemo(() => {
    if (!activeSearchResponse) {
      return filterPublicMapItems(items, { query: deferredQuery, layers });
    }
    const available = new Map(
      filterPublicMapItems(items, { query: "", layers }).map((item) => [
        item.id,
        item,
      ]),
    );
    return activeSearchResponse.matches.flatMap((match) => {
      const item = available.get(match.id);
      if (!item) {
        return [];
      }
      if (!item.openings?.length || !match.matchingOpeningIds.length) {
        return [item];
      }
      const matchingIds = new Set(match.matchingOpeningIds);
      const openings = item.openings.filter((opening) =>
        matchingIds.has(opening.id),
      );
      if (!openings.length) {
        return [];
      }
      return [
        {
          ...item,
          organization: `${openings.length.toLocaleString("en-US")} matching ${openings.length === 1 ? "role" : "roles"}`,
          openings,
        },
      ];
    });
  }, [activeSearchResponse, deferredQuery, items, layers]);
  const eventOnly = layers.length === 1 && layers[0] === "event";
  const placeOnly = layers.length === 1 && layers[0] === "place";
  const visibleItems = useMemo(
    () =>
      eventOnly
        ? matchedItems.filter((item) =>
            matchesEventTimeScope(item, eventTimeScope, now),
          )
        : matchedItems,
    [eventOnly, eventTimeScope, matchedItems, now],
  );
  const selected = visibleItems.find((item) => item.id === selectedId) ?? null;
  const selectedGroup = useMemo(() => {
    if (!selected) {
      return [];
    }
    const sectionKey = mapSectionKey(selected);
    return visibleItems
      .filter((item) => mapSectionKey(item) === sectionKey)
      .sort(
        (left, right) =>
          (randomOrder.get(left.id) ?? 0) - (randomOrder.get(right.id) ?? 0),
      );
  }, [randomOrder, selected, visibleItems]);
  const selectedGroupPosition = selected
    ? selectedGroup.findIndex((item) => item.id === selected.id)
    : -1;
  const resultItems = visibleItems;
  const {
    visibleResults,
    eventResultGroups,
    temporalFocus,
    openingCount,
    eventCount,
    placeCount,
    nonSpatialCount,
  } = useMemo(() => {
    const nearby = prioritizeNearbyItems(
      resultItems.filter((item) => isInsideBounds(item, viewportBounds)),
    );
    const nearbyIds = new Set(nearby.map((item) => item.id));
    const results = [
      ...nearby,
      ...resultItems.filter((item) => !nearbyIds.has(item.id)),
    ];
    const focus = eventOnly
      ? (results
          .map((item) => ({
            item,
            presentation: eventTimePresentation(item, now),
          }))
          .filter(
            ({ item, presentation }) =>
              itemMapGeometries(item).some(
                (geometry) => geometry.precision === "address",
              ) &&
              (presentation?.state === "happening" ||
                presentation?.state === "soon"),
          )
          .sort((left, right) => {
            const leftRank = left.presentation?.state === "happening" ? 0 : 1;
            const rightRank =
              right.presentation?.state === "happening" ? 0 : 1;
            return (
              leftRank - rightRank ||
              (left.presentation?.startValue ?? 0) -
                (right.presentation?.startValue ?? 0)
            );
          })[0] ?? null)
      : null;

    return {
      nearbyItems: nearby,
      visibleResults: results,
      eventResultGroups: eventOnly ? groupEventResults(results, now) : [],
      temporalFocus: focus,
      openingCount: resultItems.reduce(
        (total, item) => total + (item.openings?.length ?? 0),
        0,
      ),
      eventCount: resultItems.filter((item) => item.kind === "event").length,
      placeCount: resultItems.filter((item) =>
        publicMapItemLayers(item).includes("place"),
      ).length,
      nonSpatialCount:
        resultItems.length -
        resultItems.filter((item) => itemMapGeometries(item).length > 0).length,
    };
  }, [eventOnly, now, resultItems, viewportBounds]);
  const layerCounts = useMemo(
    () => ({
      job: items.reduce(
        (total, item) =>
          total + (item.kind === "job" ? (item.openings?.length ?? 0) : 0),
        0,
      ),
      event: items.filter((item) => item.kind === "event").length,
      place: items.filter((item) => publicMapItemLayers(item).includes("place"))
        .length,
    }),
    [items],
  );
  const resultCountLabel =
    layers.length === 1 && layers[0] === "job"
      ? `${openingCount.toLocaleString("en-US")} openings · ${resultItems.length.toLocaleString("en-US")} organizations`
      : layers.length === 1 && layers[0] === "event"
        ? `${eventCount.toLocaleString("en-US")} events`
        : layers.length === 1 && layers[0] === "place"
          ? `${placeCount.toLocaleString("en-US")} verified ${placeCount === 1 ? "place" : "places"}`
          : [
              openingCount
                ? `${openingCount.toLocaleString("en-US")} jobs`
                : null,
              eventCount
                ? `${eventCount.toLocaleString("en-US")} events`
                : null,
              placeCount
                ? `${placeCount.toLocaleString("en-US")} ${placeCount === 1 ? "place" : "places"}`
                : null,
            ]
              .filter((value): value is string => Boolean(value))
              .join(" · ");

  const syncUrl = useCallback(
    (next: {
      query?: string;
      layers?: PublicMapLayer[];
      selectedId?: string | null;
    }) => {
      if (!["/", "/jobs", "/events"].includes(window.location.pathname)) {
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const nextQuery = next.query ?? query;
      const nextLayers = next.layers ?? layers;
      const nextSelected =
        next.selectedId === undefined ? selectedId : next.selectedId;
      const nextPath = canonicalMapPath(nextLayers);
      if (nextQuery.trim()) {
        params.set("q", nextQuery.trim());
      } else {
        params.delete("q");
      }
      const defaults = readPublicMapView(
        nextPath,
        new URLSearchParams(),
      ).layers;
      if (nextLayers.join(",") === defaults.join(",")) {
        params.delete("layers");
      } else {
        params.set("layers", nextLayers.join(","));
      }
      if (nextSelected) {
        params.set("item", nextSelected);
      } else {
        params.delete("item");
      }
      window.history.replaceState(
        null,
        "",
        `${nextPath}${params.size ? `?${params}` : ""}`,
      );
    },
    [layers, query, selectedId],
  );

  useEffect(() => {
    const timeout = window.setTimeout(() => syncUrl({ query }), 220);
    return () => window.clearTimeout(timeout);
  }, [query, syncUrl]);

  useEffect(() => {
    if (selectedId && !visibleItems.some((item) => item.id === selectedId)) {
      setDetailsOpen(false);
      setSelectedId(null);
      syncUrl({ selectedId: null });
    }
  }, [deferredQuery, layers, selectedId, syncUrl, visibleItems]);

  const openDetails = useCallback(() => {
    if (!selectedId) {
      return;
    }
    if (document.activeElement instanceof HTMLElement) {
      selectionOriginRef.current = document.activeElement;
    }
    setDetailsOpen(true);
    window.setTimeout(
      () => inspectorRef.current?.focus({ preventScroll: true }),
      0,
    );
  }, [selectedId]);

  function selectItem(id: string) {
    if (selectedId === id) {
      openDetails();
      return;
    }
    if (document.activeElement instanceof HTMLElement) {
      selectionOriginRef.current = document.activeElement;
    }
    setSelectedId(id);
    setDetailsOpen(true);
    syncUrl({ selectedId: id });
    window.setTimeout(
      () => inspectorRef.current?.focus({ preventScroll: true }),
      0,
    );
  }

  const closeInspector = useCallback(() => {
    const previousId = selectedId;
    const origin = selectionOriginRef.current;
    selectionOriginRef.current = null;
    setDetailsOpen(false);
    if (previousId) {
      window.setTimeout(() => {
        if (origin?.isConnected) {
          origin.focus({ preventScroll: true });
          return;
        }
        const selector = `[data-map-item-id="${CSS.escape(previousId)}"]`;
        document
          .querySelector<HTMLButtonElement>(selector)
          ?.focus({ preventScroll: true });
      }, 0);
    }
  }, [selectedId]);

  const clearSelection = useCallback(() => {
    setDetailsOpen(false);
    setSelectedId(null);
    syncUrl({ selectedId: null });
  }, [syncUrl]);

  useEffect(() => {
    if (!selectedId) {
      return;
    }
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (detailsOpen) {
          closeInspector();
        } else {
          clearSelection();
        }
      }
    };
    document.addEventListener("keydown", dismissOnEscape);
    return () => document.removeEventListener("keydown", dismissOnEscape);
  }, [clearSelection, closeInspector, detailsOpen, selectedId]);

  function moveWithinSelectedGroup(direction: -1 | 1) {
    if (selectedGroup.length < 2 || selectedGroupPosition < 0) {
      return;
    }
    const nextPosition =
      (selectedGroupPosition + direction + selectedGroup.length) %
      selectedGroup.length;
    const nextItem = selectedGroup[nextPosition];
    if (nextItem) {
      setSelectedId(nextItem.id);
      setDetailsOpen(true);
      syncUrl({ selectedId: nextItem.id });
      window.setTimeout(
        () => inspectorRef.current?.focus({ preventScroll: true }),
        0,
      );
    }
  }

  function toggleLayer(layer: PublicMapLayer) {
    const next = layers.includes(layer)
      ? layers.length === 1
        ? layers
        : layers.filter((candidate) => candidate !== layer)
      : [...layers, layer];
    setLayers(next);
    syncUrl({ layers: next });
    if (query.trim()) {
      void runSearch(query, next, askTurns);
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextQuery = askDraft.trim();
    if (!nextQuery) {
      return;
    }
    setQuery(nextQuery);
    setAskDraft("");
    setAskOpen(true);
    void runSearch(nextQuery, layers, askTurns);
  }

  function changeQuery(nextQuery: string) {
    setAskDraft(nextQuery);
  }

  function clearSearch() {
    setQuery("");
    setAskDraft("");
    setAskTurns([]);
    resetSearch();
  }

  function closeAsk() {
    clearSearch();
    setAskOpen(false);
  }

  function focusAskResult(id: string) {
    setSelectedId(id);
    setDetailsOpen(false);
    syncUrl({ selectedId: id });
  }

  const renderResultRow = (item: PublicMapItem) => (
    <ResultRow
      key={item.id}
      item={item}
      timePresentation={eventTimePresentation(item, now)}
      searchMatch={searchMatches.get(item.id)}
      active={item.id === selectedId}
      saved={saved.has(item.id)}
      hovered={hoveredId === item.id}
      onSelect={() => selectItem(item.id)}
      onSave={() => toggleSaved(item.id)}
      onHover={(hovered) => setHoveredId(hovered ? item.id : null)}
    />
  );

  return (
    <Field
      className={`${styles["shell"]} bp-system`}
      data-bp-map-shell
      data-hydrated={hydrated ? "true" : undefined}
    >
      <a href="#map-results" className={styles["skipLink"]}>
        Skip to results
      </a>

      <aside
        className={styles["workspacePanel"]}
        aria-label="Buffalo map workspace"
        data-ask-open={askOpen || undefined}
      >
        <header className={styles["topbar"]}>
          <div className={styles["panelIdentity"]}>
            <Link
              href="/"
              data-brand-link
              className={styles["brand"]}
              aria-label="Buffalo Projects map home"
            >
              <BuffaloProjectsMark />
              <span>BUFFALO PROJECTS</span>
            </Link>
            <div className={styles["cityIdentity"]}>
              <span>
                <MapPin aria-hidden weight="fill" /> Buffalo / Western New York
              </span>
            </div>
          </div>
          <div className={styles["panelActions"]}>
            <Link
              href="/methodology/jobs-and-events"
              className={styles["panelInfo"]}
              title="Source methodology"
              aria-label="Source methodology"
            >
              <Info aria-hidden />
            </Link>
          </div>
        </header>

        {askOpen ? null : (
          <div className={styles["searchSurface"]}>
            <button
              type="button"
              className={styles["askLauncher"]}
              onClick={() => setAskOpen(true)}
              aria-label="Ask the Buffalo map"
            >
              <span className={styles["askLauncherIcon"]} aria-hidden="true">
                <Sparkle weight="fill" />
              </span>
              <span>
                <strong>Ask the map</strong>
              </span>
              <ArrowRight aria-hidden />
            </button>
          </div>
        )}

        <Rail
          as="nav"
          id="map-layer-controls"
          className={styles["navRail"]}
          aria-label="Map layers"
          data-active-count={layers.length}
        >
          <div className={styles["navRailTop"]}>
            {LAYERS.map(({ id, label, icon: Icon }) => {
              const active = layers.includes(id);
              const onlyVisibleLayer = active && layers.length === 1;
              const count = layerCounts[id];
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  aria-disabled={onlyVisibleLayer || undefined}
                  aria-label={
                    onlyVisibleLayer
                      ? `${label} is the only visible layer`
                      : `${active ? "Hide" : "Show"} ${label}`
                  }
                  data-layer-state={
                    onlyVisibleLayer ? "solo" : active ? "on" : "off"
                  }
                  title={
                    onlyVisibleLayer
                      ? `${label} is the only visible layer`
                      : `${active ? "Hide" : "Show"} ${label}`
                  }
                  onClick={() => toggleLayer(id)}
                >
                  <Icon aria-hidden weight={active ? "fill" : "regular"} />
                  <span className={styles["layerLabel"]}>{label}</span>
                  {count === null ? null : (
                    <span className={styles["layerCount"]}>
                      {count.toLocaleString("en-US")}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </Rail>

        <section
          className={styles["resultsRail"]}
          id="map-results"
          aria-label="Local results"
          tabIndex={-1}
          data-ask-open={askOpen || undefined}
        >
          {askOpen ? (
            <>
              <header className={styles["askThreadHeader"]}>
                <span>
                  <Sparkle aria-hidden weight="fill" />
                  Ask the map
                </span>
                <RegistryButton
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={closeAsk}
                  aria-label="Close Ask and show all map results"
                  title="Close Ask"
                >
                  <X aria-hidden />
                </RegistryButton>
              </header>

              <div className={styles["askThreadScroll"]}>
                {askTurns
                  .filter((turn) => turn.query !== query)
                  .map((turn, index) => (
                    <article
                      className={styles["askPreviousTurn"]}
                      key={`${index}:${turn.query}`}
                    >
                      <strong>{turn.query}</strong>
                      <span>{turn.interpretation}</span>
                    </article>
                  ))}

                <article
                  className={styles["askCurrentTurn"]}
                  data-empty={!query || undefined}
                >
                  <span className={styles["askEyebrow"]}>Your question</span>
                  <h1>
                    {query || "What are you trying to make happen in Buffalo?"}
                  </h1>
                  {query ? (
                    <div className={styles["askAnswer"]}>
                      <span aria-hidden="true">
                        <Sparkle weight="fill" />
                      </span>
                      <p
                        aria-live="polite"
                        aria-busy={searchState.status === "searching"}
                      >
                        {askResponseCopy(
                          searchState.status,
                          activeSearchResponse,
                        )}
                      </p>
                    </div>
                  ) : (
                    <p>
                      Ask in your own words. I’ll use published local sources
                      and keep the map in view.
                    </p>
                  )}
                </article>

                {query && visibleResults.length ? (
                  <ol
                    className={styles["askResults"]}
                    aria-label="Ranked results"
                  >
                    {visibleResults.slice(0, 8).map((item, index) => (
                      <AskResultRow
                        key={item.id}
                        item={item}
                        rank={index + 1}
                        match={searchMatches.get(item.id)}
                        active={item.id === selectedId}
                        href={
                          item.kind === "venue"
                            ? mapCohortHref
                            : (item.sourceUrl ?? item.detailPath)
                        }
                        onSelect={() => focusAskResult(item.id)}
                        onHover={(hovered) =>
                          setHoveredId(hovered ? item.id : null)
                        }
                      />
                    ))}
                  </ol>
                ) : null}

                {offerOpenCohort ? (
                  <Link
                    href={mapCohortHref}
                    className={styles["askContinuation"]}
                  >
                    <span>
                      <strong>Bring this question to Open Cohort</strong>
                      <small>
                        Your words stay editable before you decide whether to
                        register interest.
                      </small>
                    </span>
                    <ArrowRight aria-hidden />
                  </Link>
                ) : null}
              </div>

              <form
                className={styles["askComposer"]}
                onSubmit={submitSearch}
                role="search"
              >
                <InputGroup className={styles["askInputGroup"]}>
                  <InputGroupAddon align="inline-start">
                    <InputGroupText>
                      <Sparkle aria-hidden weight="fill" />
                    </InputGroupText>
                  </InputGroupAddon>
                  <InputGroupInput
                    id="public-map-search"
                    value={askDraft}
                    maxLength={240}
                    role="searchbox"
                    aria-label="Search the Buffalo map"
                    onChange={(event) => changeQuery(event.target.value)}
                    placeholder={
                      query ? "Ask a follow-up" : "Ask the Buffalo map"
                    }
                    autoFocus={!query}
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      type="submit"
                      size="icon-sm"
                      className={styles["askSend"]}
                      disabled={!askDraft.trim()}
                      aria-label="Find matching results"
                      title="Ask the map"
                      data-search-submit
                    >
                      <ArrowUp aria-hidden />
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
                <small>
                  Buffalo Projects summarizes published sources. Open the source
                  before acting.
                </small>
              </form>
            </>
          ) : (
            <>
              {placeOnly ? null : (
                <div className={styles["resultsHeading"]}>
                  <div>
                    <h1>{resultsHeading(layers)}</h1>
                    <span aria-live="polite">{resultCountLabel}</span>
                    {nonSpatialCount ? (
                      <small>
                        {nonSpatialCount.toLocaleString("en-US")} online or
                        non-spatial
                      </small>
                    ) : null}
                  </div>
                  <Link
                    href={mapCohortHref}
                    className={styles["mobileCohortLink"]}
                  >
                    Open Cohort
                    <ArrowRight aria-hidden />
                  </Link>
                </div>
              )}
              {eventOnly ? (
                <div
                  className={styles["eventTimeScopes"]}
                  role="group"
                  aria-label="Event time"
                >
                  {EVENT_TIME_SCOPES.map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={eventTimeScope === id}
                      onClick={() => setEventTimeScope(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ) : null}
              <div
                className={styles["mobileLayerRow"]}
                id="mobile-map-layer-controls"
                aria-label="Map layers"
                data-active-count={layers.length}
              >
                {LAYERS.map(({ id, label, icon: Icon }) => {
                  const count = layerCounts[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={layers.includes(id)}
                      onClick={() => toggleLayer(id)}
                    >
                      <Icon
                        aria-hidden
                        weight={layers.includes(id) ? "fill" : "regular"}
                      />
                      <span>{label}</span>
                      {count === null ? null : (
                        <small>{count.toLocaleString("en-US")}</small>
                      )}
                    </button>
                  );
                })}
              </div>
              {visibleResults.length ? (
                <div className={styles["resultsList"]}>
                  {eventOnly ? (
                    eventResultGroups.map((group) => (
                      <section
                        key={group.id}
                        className={styles["eventTimeGroup"]}
                        aria-labelledby={`event-time-${group.id}`}
                      >
                        <header className={styles["eventTimeGroupHeading"]}>
                          <h2 id={`event-time-${group.id}`}>{group.label}</h2>
                          {group.detail ? <span>{group.detail}</span> : null}
                        </header>
                        <ol>{group.items.map(renderResultRow)}</ol>
                      </section>
                    ))
                  ) : (
                    <ol>{visibleResults.map(renderResultRow)}</ol>
                  )}
                </div>
              ) : (
                <div className={styles["emptyState"]}>
                  <Compass aria-hidden weight="light" />
                  <strong>
                    {activeSearchResponse?.goal === "make"
                      ? "The map can find support. It cannot make this for you."
                      : activeSearchResponse
                        ? "Nothing strong matches yet."
                        : eventOnly
                          ? eventScopeEmptyCopy(eventTimeScope).title
                          : emptyCopy(layers)}
                  </strong>
                  <p>
                    {activeSearchResponse?.goal === "make"
                      ? "Check the source-backed results or bring the idea to the planned Open Cohort. You stay in charge of what it becomes."
                      : activeSearchResponse
                        ? "Try a more specific phrase or turn on another layer."
                        : eventOnly
                          ? eventScopeEmptyCopy(eventTimeScope).detail
                          : "Try a broader phrase or turn on another layer."}
                  </p>
                </div>
              )}
            </>
          )}
        </section>
      </aside>

      <Frame
        className={styles["mapStage"]}
        data-bp-map-stage
        aria-label="Buffalo area map"
      >
        <div className={styles["mapCanvas"]} data-bp-map-canvas>
          <PublicMapCanvas
            items={visibleItems}
            temporalFocus={
              temporalFocus?.presentation?.markerLabel &&
              (temporalFocus.presentation.state === "happening" ||
                temporalFocus.presentation.state === "soon")
                ? {
                    id: temporalFocus.item.id,
                    state: temporalFocus.presentation.state,
                    label: temporalFocus.presentation.markerLabel,
                    progress: temporalFocus.presentation.countdownProgress,
                  }
                : null
            }
            selectedId={selectedId}
            hoveredId={hoveredId}
            onSelect={selectItem}
            onOpenDetails={openDetails}
            onClearSelection={clearSelection}
            onHover={setHoveredId}
            onReady={handleMapReady}
            onUnavailable={handleMapUnavailable}
            onViewportChange={setViewportBounds}
          />
        </div>
        <div className={styles["mapTools"]}>
          <Link
            href={mapCohortHref}
            className={styles["mapRegion"]}
            aria-label="Bring what you are trying to do"
          >
            <span>Bring what you are trying to do</span>
            <ArrowRight aria-hidden />
          </Link>
          <Link
            href="/methodology/jobs-and-events"
            className={styles["mapToolButton"]}
            aria-label="Source methodology"
            title="Source methodology"
          >
            <Info aria-hidden />
          </Link>
          <button
            type="button"
            className={styles["mapToolButton"]}
            aria-label="Choose map layers"
            title="Choose map layers"
            onClick={() => {
              const controls = window.matchMedia("(max-width: 840px)").matches
                ? "#mobile-map-layer-controls button"
                : "#map-layer-controls button";
              document
                .querySelector<HTMLButtonElement>(controls)
                ?.focus({ preventScroll: true });
            }}
          >
            <MapTrifold aria-hidden />
          </button>
        </div>
        <div className={styles["mapAtmosphere"]} aria-hidden />
        {mapState === "loading" ? (
          <div className={styles["mapStatus"]} role="status">
            <span /> Loading the public map
          </div>
        ) : null}
        {mapState === "unavailable" ? (
          <div className={styles["mapUnavailable"]} role="alert">
            <MapTrifold aria-hidden weight="light" />
            <strong>The map could not load.</strong>
            <span>Every result is still available in the list.</span>
          </div>
        ) : null}
      </Frame>

      {selected && detailsOpen ? (
        <Inspector
          key={selected.id}
          item={selected}
          groupPosition={Math.max(selectedGroupPosition, 0)}
          groupCount={selectedGroup.length}
          onPrevious={() => moveWithinSelectedGroup(-1)}
          onNext={() => moveWithinSelectedGroup(1)}
          saved={saved.has(selected.id)}
          onSave={() => toggleSaved(selected.id)}
          onClose={closeInspector}
          cohortHref={openCohortPath(query)}
          inspectorRef={inspectorRef}
        />
      ) : null}
    </Field>
  );
}
