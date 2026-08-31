"use client";

import {
  ArrowRight,
  ArrowSquareOut,
  BookmarkSimple,
  Briefcase,
  Buildings,
  CalendarDots,
  CaretLeft,
  CaretRight,
  Check,
  Compass,
  Info,
  MagnifyingGlass,
  MapPin,
  MapTrifold,
  Sparkle,
  SquaresFour,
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
import type { RefObject } from "react";

import {
  eventTimePresentation,
  groupEventResults,
  matchesEventTimeScope,
  type EventTimePresentation,
  type EventTimeScope,
} from "./eventPresentation";
import {
  filterPublicMapFieldItems,
  isPublicMapObjectInspectorProjection,
  type PublicMapFieldProjection,
  type PublicMapObjectInspectorProjection,
} from "./projections";
import { publicMapItemLayers, readPublicMapView } from "./publicMap";
import styles from "./PublicMapShell.module.css";
import type {
  PublicMapBounds,
  PublicMapFieldItem,
  PublicMapItem,
  PublicMapLayer,
} from "./types";
import { useSavedMapItems } from "./useSavedMapItems";

import {
  Field,
  Frame,
  Inspector as SystemInspector,
  Rail,
} from "@/components/composition/SystemComposition";
import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
const PublicMapCanvas = dynamic(
  () => import("./PublicMapCanvas").then((module) => module.PublicMapCanvas),
  { ssr: false },
);

const LAYERS: ReadonlyArray<{
  id: PublicMapLayer;
  label: string;
  icon: typeof Briefcase;
}> = [
  { id: "job", label: "Work", icon: Briefcase },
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

function itemMapGeometries(
  item: Pick<PublicMapFieldItem, "geometry" | "mapPlacements">,
) {
  if (item.mapPlacements?.length) {
    return item.mapPlacements.map((placement) => placement.geometry);
  }
  return item.geometry ? [item.geometry] : [];
}

function mapSectionKey(item: PublicMapFieldItem): string {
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

function shuffledIds(items: readonly PublicMapFieldItem[]): string[] {
  const ids = items.map((item) => item.id);
  for (let index = ids.length - 1; index > 0; index -= 1) {
    const random = new Uint32Array(1);
    window.crypto.getRandomValues(random);
    const swapIndex = (random[0] ?? 0) % (index + 1);
    [ids[index], ids[swapIndex]] = [ids[swapIndex]!, ids[index]!];
  }
  return ids;
}

function kindLabel(kind: PublicMapFieldItem["kind"]): string {
  if (kind === "job") {
    return "Job";
  }
  if (kind === "event") {
    return "External event";
  }
  if (kind === "venue") {
    return "Place";
  }
  return "Place";
}

function itemKindLabel(item: PublicMapFieldItem | PublicMapItem): string {
  if (item.objectType === "organization") {
    return "Hiring organization";
  }
  return item.kind === "job" ? "Hiring" : kindLabel(item.kind);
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

function savedEmptyCopy(layers: readonly PublicMapLayer[]): string {
  if (layers.length === 1 && layers[0] === "job") {
    return "No saved openings in this view.";
  }
  if (layers.length === 1 && layers[0] === "event") {
    return "No saved events in this view.";
  }
  return "Nothing saved in these layers yet.";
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
  item: PublicMapFieldItem,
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
  items: readonly PublicMapFieldItem[],
): PublicMapFieldItem[] {
  const rank = (item: PublicMapFieldItem): number => {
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
  active,
  saved,
  hovered,
  onSelect,
  onSave,
  onHover,
}: {
  item: PublicMapFieldItem;
  timePresentation: EventTimePresentation | null;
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
  const sourceSummary =
    item.sources && item.sources.length > 1
      ? `${item.sources.length.toLocaleString("en-US")} credited sources`
      : item.sourceName;
  const locationDetails = (
    <>
      <MapPin
        aria-hidden
        weight={primaryGeometry?.precision === "address" ? "regular" : "light"}
      />
      <span>
        <strong>{locationName}</strong>
        <small>
          {precision} <span aria-hidden>·</span> {sourceSummary}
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
                  ? "PLACE"
                  : "MAKE"}
          </span>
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

        {item.sources && item.sources.length > 1 ? (
          <section
            className={styles["openingPreview"]}
            aria-label="Credited sources"
          >
            <div className={styles["openingPreviewHeading"]}>
              <strong>Credited sources</strong>
              <span>{item.sources.length.toLocaleString("en-US")}</span>
            </div>
            <ul>
              {item.sources.map((source) => (
                <li key={source.id}>
                  {source.url ? (
                    <a href={source.url} target="_blank" rel="noreferrer">
                      <span>
                        <strong>{source.name}</strong>
                      </span>
                      <ArrowSquareOut aria-hidden />
                    </a>
                  ) : (
                    <span>
                      <strong>{source.name}</strong>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className={styles["inspectorActions"]}>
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
  field,
  nowIso = new Date().toISOString(),
  liveClock = false,
}: {
  field: PublicMapFieldProjection;
  nowIso?: string;
  liveClock?: boolean;
}) {
  const items = field.data.items;
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [hydrated, setHydrated] = useState(false);
  const initialView = useMemo(
    () =>
      readPublicMapView(pathname, new URLSearchParams(searchParams.toString())),
    [pathname, searchParams],
  );
  const [layers, setLayers] = useState<PublicMapLayer[]>(initialView.layers);
  const [query, setQuery] = useState(initialView.query);
  const deferredQuery = useDeferredValue(query);
  const [savedOnly, setSavedOnly] = useState(false);
  const [eventTimeScope, setEventTimeScope] =
    useState<EventTimeScope>("upcoming");
  const [now, setNow] = useState(() => new Date(nowIso));
  const [selectedId, setSelectedId] = useState<string | null>(
    initialView.selectedId,
  );
  const [detailsOpen, setDetailsOpen] = useState(
    Boolean(initialView.selectedId),
  );
  const [inspectorProjection, setInspectorProjection] =
    useState<PublicMapObjectInspectorProjection | null>(null);
  const [inspectorState, setInspectorState] = useState<
    "idle" | "loading" | "error"
  >("idle");
  const [inspectorRetry, setInspectorRetry] = useState(0);
  const inspectorCacheRef = useRef(
    new Map<string, PublicMapObjectInspectorProjection>(),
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
  const composerRef = useRef<HTMLInputElement>(null);
  const selectionOriginRef = useRef<HTMLElement | null>(null);
  const { saved, toggle: toggleSaved } = useSavedMapItems();
  const handleMapReady = useCallback(() => setMapState("ready"), []);
  const handleMapUnavailable = useCallback(
    () => setMapState("unavailable"),
    [],
  );

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    const focusComposer = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        composerRef.current?.focus();
      }
    };
    document.addEventListener("keydown", focusComposer);
    return () => document.removeEventListener("keydown", focusComposer);
  }, []);

  useEffect(() => {
    if (liveClock) {
      setNow(new Date());
    }
    const interval = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(interval);
  }, [liveClock]);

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

  useEffect(() => {
    if (!selectedId || !detailsOpen) {
      setInspectorProjection(null);
      setInspectorState("idle");
      return;
    }
    const cached = inspectorCacheRef.current.get(selectedId);
    if (cached) {
      setInspectorProjection(cached);
      setInspectorState("idle");
      return;
    }

    const controller = new AbortController();
    setInspectorProjection(null);
    setInspectorState("loading");
    void fetch(`/api/map/objects/${encodeURIComponent(selectedId)}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Object Inspector unavailable");
        }
        const value: unknown = await response.json();
        if (
          !isPublicMapObjectInspectorProjection(value) ||
          value.data.item.id !== selectedId
        ) {
          throw new Error("Invalid Object Inspector projection");
        }
        inspectorCacheRef.current.set(selectedId, value);
        setInspectorProjection(value);
        setInspectorState("idle");
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setInspectorState("error");
      });
    return () => controller.abort();
  }, [detailsOpen, inspectorRetry, selectedId]);

  useEffect(() => {
    if (detailsOpen && inspectorProjection?.data.item.id === selectedId) {
      inspectorRef.current?.focus({ preventScroll: true });
    }
  }, [detailsOpen, inspectorProjection, selectedId]);

  const matchedItems = useMemo(() => {
    const matches = filterPublicMapFieldItems(items, {
      query: deferredQuery,
      layers,
    });
    return savedOnly ? matches.filter((item) => saved.has(item.id)) : matches;
  }, [deferredQuery, items, layers, saved, savedOnly]);
  const eventOnly = layers.length === 1 && layers[0] === "event";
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
            const rightRank = right.presentation?.state === "happening" ? 0 : 1;
            return (
              leftRank - rightRank ||
              (left.presentation?.startValue ?? 0) -
                (right.presentation?.startValue ?? 0)
            );
          })[0] ?? null)
      : null;

    return {
      visibleResults: results,
      eventResultGroups: eventOnly ? groupEventResults(results, now) : [],
      temporalFocus: focus,
      openingCount: resultItems.reduce(
        (total, item) => total + (item.kind === "job" ? item.recordCount : 0),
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
        (total, item) => total + (item.kind === "job" ? item.recordCount : 0),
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
      const nextQuery = next.query === undefined ? query : next.query;
      const nextLayers = next.layers ?? layers;
      const nextSelected =
        next.selectedId === undefined ? selectedId : next.selectedId;
      const nextPath = canonicalMapPath(nextLayers);
      if (nextQuery.trim()) {
        params.set("q", nextQuery.trim().slice(0, 240));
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

  function updateQuery(value: string) {
    const nextQuery = value.slice(0, 240);
    setQuery(nextQuery);
    syncUrl({ query: nextQuery });
  }

  useEffect(() => {
    if (selectedId && !visibleItems.some((item) => item.id === selectedId)) {
      setDetailsOpen(false);
      setSelectedId(null);
      syncUrl({ selectedId: null });
    }
  }, [layers, selectedId, syncUrl, visibleItems]);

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

  function showLayer(layer: PublicMapLayer) {
    const next = [layer];
    setLayers(next);
    syncUrl({ layers: next });
  }

  function showAllLayers() {
    const next = LAYERS.map(({ id }) => id);
    setLayers(next);
    syncUrl({ layers: next });
  }

  const renderResultRow = (item: PublicMapFieldItem) => (
    <ResultRow
      key={item.id}
      item={item}
      timePresentation={eventTimePresentation(item, now)}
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

      <header className={styles["topbar"]}>
        <Link
          href="/"
          data-brand-link
          className={styles["brand"]}
          aria-label="Buffalo Projects map home"
        >
          <BuffaloProjectsMark />
          <span>BUFFALO PROJECTS</span>
        </Link>

        <form
          className={styles["globalComposer"]}
          role="search"
          onSubmit={(event) => event.preventDefault()}
        >
          <MagnifyingGlass aria-hidden />
          <input
            ref={composerRef}
            type="search"
            value={query}
            onChange={(event) => updateQuery(event.target.value)}
            placeholder="What are you looking for in Buffalo?"
            aria-label="Search the Buffalo map"
            autoComplete="off"
          />
          {query ? (
            <button
              type="button"
              onClick={() => updateQuery("")}
              aria-label="Clear map search"
              title="Clear search"
            >
              <X aria-hidden />
            </button>
          ) : (
            <kbd aria-hidden>⌘ K</kbd>
          )}
        </form>

        <div className={styles["frameActions"]}>
          <button
            type="button"
            className={styles["frameSaved"]}
            aria-pressed={savedOnly}
            aria-label={`Saved, ${saved.size.toLocaleString("en-US")} items`}
            onClick={() => setSavedOnly((current) => !current)}
          >
            <BookmarkSimple
              aria-hidden
              weight={savedOnly ? "fill" : "regular"}
            />
            <span>Saved</span>
            {saved.size ? (
              <small>{saved.size.toLocaleString("en-US")}</small>
            ) : null}
          </button>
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

      <aside
        className={styles["workspacePanel"]}
        aria-label="Buffalo map controls and results"
      >
        <section
          className={styles["resultsRail"]}
          id="map-results"
          aria-label="Local results"
          tabIndex={-1}
        >
          <>
            <div className={styles["resultsHeading"]}>
              <div>
                <span className={styles["liveLabel"]}>
                  <i aria-hidden /> Live
                </span>
                <h1>{resultsHeading(layers)}</h1>
                <span aria-live="polite">{resultCountLabel}</span>
                {nonSpatialCount ? (
                  <small>
                    {nonSpatialCount.toLocaleString("en-US")} online or
                    non-spatial
                  </small>
                ) : null}
              </div>
            </div>
            <Rail
              as="nav"
              id="map-layer-controls"
              className={styles["navRail"]}
              aria-label="Map lenses"
              data-active-count={layers.length}
            >
              <div className={styles["navRailTop"]}>
                <button
                  type="button"
                  aria-pressed={layers.length === LAYERS.length}
                  aria-label="Show all results"
                  onClick={showAllLayers}
                >
                  <SquaresFour
                    aria-hidden
                    weight={
                      layers.length === LAYERS.length ? "fill" : "regular"
                    }
                  />
                  <span className={styles["layerLabel"]}>All</span>
                </button>
                {LAYERS.map(({ id, label, icon: Icon }) => {
                  const active = layers.includes(id);
                  const onlyVisibleLayer = active && layers.length === 1;
                  const count = layerCounts[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={onlyVisibleLayer}
                      aria-disabled={onlyVisibleLayer || undefined}
                      aria-label={
                        onlyVisibleLayer
                          ? `${label} is the current lens`
                          : `Show ${label}`
                      }
                      data-layer-state={onlyVisibleLayer ? "solo" : "off"}
                      title={
                        onlyVisibleLayer
                          ? `${label} is the current lens`
                          : `Show ${label}`
                      }
                      onClick={() => showLayer(id)}
                    >
                      <Icon
                        aria-hidden
                        weight={onlyVisibleLayer ? "fill" : "regular"}
                      />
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
              <button
                type="button"
                aria-pressed={layers.length === LAYERS.length}
                onClick={showAllLayers}
              >
                <SquaresFour
                  aria-hidden
                  weight={layers.length === LAYERS.length ? "fill" : "regular"}
                />
                <span>All</span>
              </button>
              {LAYERS.map(({ id, label, icon: Icon }) => {
                const count = layerCounts[id];
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={layers.length === 1 && layers.includes(id)}
                    onClick={() => showLayer(id)}
                  >
                    <Icon
                      aria-hidden
                      weight={
                        layers.length === 1 && layers.includes(id)
                          ? "fill"
                          : "regular"
                      }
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
                  {eventOnly
                    ? eventScopeEmptyCopy(eventTimeScope).title
                    : savedOnly
                      ? savedEmptyCopy(layers)
                      : emptyCopy(layers)}
                </strong>
                <p>
                  {eventOnly
                    ? eventScopeEmptyCopy(eventTimeScope).detail
                    : savedOnly
                      ? "Turn off Saved to return to every published result."
                      : query
                        ? "Try a shorter phrase or clear the search."
                        : "Turn on another layer."}
                </p>
              </div>
            )}
          </>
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
            href="/open-cohort"
            className={styles["mapRegion"]}
            aria-label="Bring real work to the free working room"
          >
            <span>Bring real work to the free working room</span>
            <ArrowRight aria-hidden />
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
        inspectorProjection?.data.item.id === selected.id ? (
          <Inspector
            key={selected.id}
            item={inspectorProjection.data.item}
            groupPosition={Math.max(selectedGroupPosition, 0)}
            groupCount={selectedGroup.length}
            onPrevious={() => moveWithinSelectedGroup(-1)}
            onNext={() => moveWithinSelectedGroup(1)}
            saved={saved.has(selected.id)}
            onSave={() => toggleSaved(selected.id)}
            onClose={closeInspector}
            inspectorRef={inspectorRef}
          />
        ) : (
          <SystemInspector
            ref={inspectorRef}
            className={styles["inspector"]}
            data-bp-map-inspector
            aria-label={`${selected.title} details`}
            tabIndex={-1}
          >
            <div className={styles["inspectorTopline"]}>
              <span>{itemKindLabel(selected)}</span>
              <button
                type="button"
                onClick={closeInspector}
                aria-label="Close details"
                title="Close details"
              >
                <X aria-hidden />
              </button>
            </div>
            <div className={styles["inspectorBody"]}>
              <h2>{selected.title}</h2>
              {inspectorState === "error" ? (
                <>
                  <p role="alert">Details could not be loaded.</p>
                  <button
                    type="button"
                    className={styles["primaryAction"]}
                    onClick={() => setInspectorRetry((value) => value + 1)}
                  >
                    Try again
                  </button>
                </>
              ) : (
                <p role="status">Loading source-backed details…</p>
              )}
            </div>
          </SystemInspector>
        )
      ) : null}
    </Field>
  );
}
