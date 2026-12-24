"use client";

import {
  AnimatePresence,
  m,
  useIsPresent,
  useReducedMotion,
} from "motion/react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { RefObject } from "react";

import { itemGeometries, mapGeometryLocationKey } from "./geometryValues";
import type { MapQuestion } from "./mapQuestions";
import { MapSearchResults } from "./MapSearchResults";
import { OpeningPreview } from "./OpeningPreview";
import styles from "./PublicMapShell.module.css";
import { stressField, stressInspector } from "./stressData";
import { StressDataToggle, useStressDataset } from "./StressDataToggle";
import { useMapMountWhenIdle } from "./useMapMountWhenIdle";
import { useMapSearch } from "./useMapSearch";

import { Link } from "@/components/common/Link";
import {
  Field,
  Frame,
  Inspector as SystemInspector,
} from "@/components/composition/SystemComposition";
import { RocketLoader } from "@/components/status/RocketLoader";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Mark } from "@/components/ui/Mark";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { NativeSelect } from "@/components/ui/Select";
import { Tooltip } from "@/components/ui/Tooltip";
import {
  ArrowRight,
  ArrowSquareOut,
  BookmarkSimple,
  Calendar,
  CaretLeft,
  CaretRight,
  Check,
  Compass,
  MapPin,
  MapTrifold,
  X,
} from "@/icons";
import { outboundPathForDetail } from "@/lib/outboundLinks";
import { cn } from "@/lib/utils";
import { DeviceSavesOffer } from "@/saved/DeviceSavesOffer";
import { useSaved } from "@/saved/useSaved";
import {
  eventTimePresentation,
  groupEventResults,
  matchesEventTimeScope,
  type EventTimePresentation,
  type EventOrder,
  type EventTimeScope,
} from "@/search/eventPresentation";
import {
  filterPublicMapFieldItems,
  isPublicMapObjectInspectorProjection,
  narrowFieldItemToOpenings,
  type PublicMapFieldProjection,
  type PublicMapObjectInspectorProjection,
} from "@/search/projections";
import type { PublicSearchResponse } from "@/search/searchContract";
import type {
  PublicMapBounds,
  PublicMapFieldItem,
  PublicMapItem,
  PublicMapLayer,
} from "@/search/types";
import { usePublicMapUrl } from "@/search/usePublicMapUrl";
import {
  MAP_PATH,
  publicMapItemLayers,
  readPublicMapView,
} from "@/search/view";
import { MAP_SITE_LINKS } from "@/shell/publicNavigation";
import { DURATION, EASE } from "@/tokens/foundations";

const PublicMapCanvas = dynamic(
  () => import("./PublicMapCanvas").then((module) => module.PublicMapCanvas),
  { ssr: false },
);

const LAYERS: ReadonlyArray<{
  id: PublicMapLayer;
  label: string;
}> = [
  { id: "job", label: "Jobs" },
  { id: "event", label: "Events" },
  { id: "place", label: "Places" },
];

/** Desktop only: both at once, the list across the page, or the map alone. */
const DISPLAY_MODES = [
  { value: "split", label: "Both" },
  { value: "list", label: "List" },
  { value: "map", label: "Map" },
] as const;

const MAP_LENSES = [
  { value: "all", label: "All" },
  ...LAYERS.filter(({ id }) => id !== "place").map(({ id, label }) => ({
    value: id,
    label,
  })),
] as const;

/** "1 event", "1,284 events": every count on the Map reads through this. */
function countLabel(
  count: number,
  singular: string,
  plural = `${singular}s`,
): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`;
}

const EVENT_TIME_SCOPES: ReadonlyArray<{
  id: EventTimeScope;
  label: string;
}> = [
  { id: "upcoming", label: "Upcoming" },
  { id: "now", label: "Now" },
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
];

const EVENT_TIME_OPTIONS = EVENT_TIME_SCOPES.map(({ id, label }) => ({
  value: id,
  label,
}));

type JobOrder = "nearby" | "builders";

const JOB_ORDER_OPTIONS: ReadonlyArray<{ value: JobOrder; label: string }> = [
  { value: "nearby", label: "In view" },
  { value: "builders", label: "For builders" },
];

/** Highest classified builder fit first; organizations with none come last. */
function byBuilderFit(
  left: PublicMapFieldItem,
  right: PublicMapFieldItem,
): number {
  return (right.builderFit ?? -1) - (left.builderFit ?? -1);
}

const EVENT_ORDER_OPTIONS: ReadonlyArray<{
  value: EventOrder;
  label: string;
}> = [
  { value: "soonest", label: "Soonest" },
  { value: "builder-fit", label: "For builders" },
];

interface MixedResultGroup {
  id: "organizations" | "openings" | "events" | "places";
  label: string;
  items: PublicMapFieldItem[];
}

function groupMixedResults(
  items: readonly PublicMapFieldItem[],
): MixedResultGroup[] {
  const groups: MixedResultGroup[] = [
    {
      id: "organizations",
      label: "Organizations hiring",
      items: items.filter((item) => item.objectType === "organization"),
    },
    {
      id: "openings",
      label: "Open roles",
      items: items.filter(
        (item) => item.kind === "job" && item.objectType !== "organization",
      ),
    },
    {
      id: "events",
      label: "Upcoming events",
      items: items.filter((item) => item.kind === "event"),
    },
    {
      id: "places",
      label: "Places",
      items: items.filter(
        (item) => item.kind === "venue" && item.objectType !== "organization",
      ),
    },
  ];

  return groups.filter((group) => group.items.length > 0);
}

/**
 * Event rows sent as HTML; the rest render once the page is live. Five
 * hundred rows doubled the download, and /events and the sitemap already link
 * every event. Job rows all stay: they are the crawlable links to employers.
 */
const FIRST_PAINT_EVENT_ROWS = 40;

function firstPaintRows(
  items: readonly PublicMapFieldItem[],
): PublicMapFieldItem[] {
  let events = 0;
  return items.filter(
    (item) => item.kind !== "event" || (events += 1) <= FIRST_PAINT_EVENT_ROWS,
  );
}

function mapSectionKey(item: PublicMapFieldItem): string {
  const geometries = itemGeometries(item);
  return geometries.length === 1
    ? mapGeometryLocationKey(geometries[0]!)
    : item.id;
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
  return kindLabel(item.kind);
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

function emptyCopy(layers: readonly PublicMapLayer[], query: string): string {
  const searched = query.trim().length > 0;
  if (layers.length === 1 && layers[0] === "job") {
    return searched
      ? "No openings match this search."
      : "No openings are listed right now.";
  }
  if (layers.length === 1 && layers[0] === "event") {
    return searched
      ? "No events match this search."
      : "No events are listed right now.";
  }
  return searched
    ? "Nothing on the map matches this search yet."
    : "Nothing is listed on the map right now.";
}

function pausedJobsCopy(checkedAt: string | null): string {
  const lastCheck = checkedAt
    ? new Intl.DateTimeFormat("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(checkedAt))
    : null;
  return `We paused these listings until the sources are checked again.${lastCheck ? ` Last checked ${lastCheck}.` : ""}`;
}

function eventScopeEmptyCopy(scope: EventTimeScope, query: string) {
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
      return query.trim()
        ? {
            title: "No upcoming events match this search.",
            detail: "Try a broader phrase or clear the search.",
          }
        : {
            title: "No upcoming events are listed right now.",
            detail: "Sources are checked every day.",
          };
  }
}

/**
 * How far the results panel floats over the map's left edge. On wide screens
 * the map runs full width under a glass rail; elsewhere nothing overlaps.
 */
function useMapOcclusion(panelRef: RefObject<HTMLElement | null>): number {
  const [occluded, setOccluded] = useState(0);
  useEffect(() => {
    const panel = panelRef.current;
    const stage = panel?.parentElement?.querySelector<HTMLElement>(
      "[data-bp-map-stage]",
    );
    if (!panel || !stage) {
      return;
    }
    const measure = () => {
      const panelBox = panel.getBoundingClientRect();
      const stageBox = stage.getBoundingClientRect();
      const floats =
        !panel.hidden &&
        window.getComputedStyle(panel).visibility !== "hidden" &&
        panelBox.left < stageBox.left + stageBox.width / 2 &&
        panelBox.right > stageBox.left &&
        panelBox.right < stageBox.right;
      setOccluded(floats ? Math.round(panelBox.right - stageBox.left) : 0);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    observer.observe(stage);
    const mutations = new MutationObserver(measure);
    mutations.observe(panel.parentElement ?? panel, {
      attributes: true,
      attributeFilter: ["data-display", "hidden"],
      subtree: false,
    });
    mutations.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
    return () => {
      observer.disconnect();
      mutations.disconnect();
    };
  }, [panelRef]);
  return occluded;
}

/** Counts what an answered search matched, not everything its markers hold. */
function answeredCountLabel(results: PublicSearchResponse["results"]): string {
  const openings = results.reduce(
    (total, result) =>
      total + (result.kind === "organization" ? result.matchingOpenings : 0),
    0,
  );
  const organizations = results.filter(
    (result) => result.kind === "organization",
  ).length;
  const listings = results.length - organizations;
  return [
    openings
      ? `${openings.toLocaleString("en-US")} matching ${openings === 1 ? "opening" : "openings"} at ${organizations.toLocaleString("en-US")} ${organizations === 1 ? "organization" : "organizations"}`
      : null,
    listings
      ? `${listings.toLocaleString("en-US")} ${listings === 1 ? "event" : "events"}`
      : null,
  ]
    .filter((part): part is string => Boolean(part))
    .join(" · ");
}

function isInsideBounds(
  item: PublicMapFieldItem,
  bounds: PublicMapBounds | null,
): boolean {
  if (!bounds) {
    return true;
  }
  const geometries = itemGeometries(item);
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
    const hasAddress = itemGeometries(item).some(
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

const TITLE_SPRING = {
  type: "spring",
  stiffness: 360,
  damping: 38,
  mass: 0.8,
} as const;

// Memoized with stable id callbacks, so hovering one row re-renders two rows
// instead of the whole list.
const ResultRow = memo(function ResultRow({
  item,
  timePresentation,
  active,
  saved,
  hovered,
  hydrated,
  onSelect: selectId,
  onIntent: intendId,
  onSave: saveId,
  onHover: hoverId,
}: {
  item: PublicMapFieldItem;
  timePresentation: EventTimePresentation | null;
  active: boolean;
  saved: boolean;
  hovered: boolean;
  hydrated: boolean;
  onSelect: (id: string) => void;
  /** A press or focus that usually comes just before opening the row. */
  onIntent: (id: string) => void;
  onSave: (id: string) => void;
  onHover: (id: string, hovered: boolean) => void;
}) {
  const onSelect = () => selectId(item.id);
  const onIntent = () => intendId(item.id);
  const onSave = () => saveId(item.id);
  const onHover = (value: boolean) => hoverId(item.id, value);
  const reduce = useReducedMotion();
  // Server-rendered rows paint at once; only rows that arrive later animate.
  const [arrives] = useState(hydrated);
  // A logo or flyer that fails to load never shows as a broken image.
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const markerImage =
    item.markerImage && item.markerImage.src !== failedImage
      ? item.markerImage
      : null;
  // An event shows its own flyer, or a calendar. Everything else shows its
  // organization's logo in the shared Mark, whose empty slot (no letters, no
  // tile) keeps every title on one edge when there is none.
  const eventCover =
    item.kind === "event" && item.objectType !== "organization";
  const geometries = itemGeometries(item);
  const hasAddress = geometries.some(
    (geometry) => geometry.precision === "address",
  );
  const hasOnlyAreaGeography =
    geometries.length > 0 &&
    geometries.every((geometry) => geometry.precision === "area");

  const selectProps = {
    className: styles["resultSelect"],
    onPointerEnter: () => onHover(true),
    onPointerLeave: () => onHover(false),
    onPointerDown: onIntent,
    onFocus: () => {
      onHover(true);
      onIntent();
    },
    onBlur: () => onHover(false),
    "data-map-item-id": item.id,
    "aria-current": active ? ("true" as const) : undefined,
  };
  const rowContent = (
    <>
      {eventCover ? (
        <span
          className={styles["resultIdentity"]}
          data-kind={item.kind}
          data-calendar={markerImage ? undefined : ""}
          aria-hidden="true"
        >
          {markerImage ? (
            <Image
              src={markerImage.src}
              alt=""
              width={42}
              height={42}
              onError={() => setFailedImage(markerImage.src)}
            />
          ) : (
            <Calendar />
          )}
        </span>
      ) : (
        <Mark
          name={item.organization || item.title}
          src={item.markerImage?.src}
          size="md"
        />
      )}
      <span className={styles["resultCopy"]}>
        {/* Only the row a person is pointing at or has open can morph into
            the inspector, so only that row is a Motion element. Every row
            as one made hydration build a Motion node per result. */}
        {!reduce && (active || hovered) ? (
          <m.strong
            layoutId={`map-result-title-${item.id}`}
            transition={TITLE_SPRING}
            dir="auto"
          >
            {item.title}
          </m.strong>
        ) : (
          <strong dir="auto">{item.title}</strong>
        )}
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
        {item.organization !== item.title &&
        !(item.objectType === "organization" && item.recordCount > 0) ? (
          <span>{item.organization}</span>
        ) : null}
        {item.objectType === "organization" && item.recordCount > 0 ? (
          <span className={styles["openingCount"]}>
            {item.recordCount.toLocaleString("en-US")}{" "}
            {item.recordCount === 1 ? "open role" : "open roles"}{" "}
            <ArrowRight aria-hidden />
          </span>
        ) : null}
        {item.locationLabel ? (
          <span className={styles["resultLocation"]}>
            <MapPin aria-hidden weight={hasAddress ? "fill" : "regular"} />
            <span>
              {item.locationLabel}
              {hasOnlyAreaGeography ? <small> Approximate</small> : null}
            </span>
          </span>
        ) : null}
      </span>
    </>
  );

  return (
    <li
      className={styles["resultItem"]}
      data-arrives={arrives || undefined}
      data-active={active || undefined}
      data-hovered={hovered || undefined}
    >
      {item.detailPath ? (
        // A real link, so the server-rendered Map hands crawlers a path to
        // every detail page. A plain click keeps people on the Map.
        <ButtonLink
          href={item.detailPath}
          variant="ghost"
          size="content"
          {...selectProps}
          onClick={(event) => {
            if (
              event.button !== 0 ||
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            ) {
              return;
            }
            event.preventDefault();
            onSelect();
          }}
        >
          {rowContent}
        </ButtonLink>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="content"
          {...selectProps}
          onClick={onSelect}
        >
          {rowContent}
        </Button>
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={styles["saveIcon"]}
        aria-pressed={saved}
        aria-label={
          saved ? `Remove ${item.title} from saved` : `Save ${item.title}`
        }
        onClick={onSave}
      >
        <BookmarkSimple aria-hidden weight={saved ? "fill" : "regular"} />
      </Button>
    </li>
  );
});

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
  const reduce = useReducedMotion();
  const present = useIsPresent();
  const geometries = itemGeometries(item);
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
  const organizationDetailPath =
    item.objectType === "organization" ? (item.organizationPath ?? null) : null;
  const locationDetails = (
    <>
      <MapPin aria-hidden />
      <span>
        <strong>{locationName}</strong>
        <small>
          {precision} <span aria-hidden>·</span> {sourceSummary}
        </small>
      </span>
      {organizationDetailPath || (item.detailPath && !item.openings) ? (
        <ArrowRight aria-hidden />
      ) : null}
    </>
  );
  return (
    <m.aside
      ref={inspectorRef}
      data-slot="system-inspector"
      layoutId={reduce ? undefined : "map-inspector-surface"}
      initial={reduce ? false : { opacity: 0, scale: 0.96, y: 16 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      // Closing is a response: it leaves on the short exit beat, not on the
      // opening spring's long tail.
      exit={
        reduce
          ? { opacity: 0 }
          : {
              opacity: 0,
              scale: 0.98,
              y: 12,
              transition: { duration: DURATION.exit, ease: EASE.out },
            }
      }
      transition={
        reduce
          ? { duration: DURATION.micro }
          : { type: "spring", stiffness: 360, damping: 38, mass: 0.8 }
      }
      style={{ borderRadius: 24 }}
      inert={!present}
      aria-hidden={!present || undefined}
      className={styles["inspector"]}
      data-bp-map-inspector
      data-inspector-state="ready"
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
              <Tooltip label="Previous result">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={onPrevious}
                  aria-label="Show previous result at this location"
                >
                  <CaretLeft aria-hidden />
                </Button>
              </Tooltip>
              <Tooltip label="Next result">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={onNext}
                  aria-label="Show next result at this location"
                >
                  <CaretRight aria-hidden />
                </Button>
              </Tooltip>
            </>
          ) : null}
          <Tooltip label="Close details">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label="Close details"
            >
              <X aria-hidden />
            </Button>
          </Tooltip>
        </div>
      </div>

      {item.image ? (
        <div
          className={styles["inspectorImage"]}
          data-bp-inspector-media
          data-kind={item.kind}
        >
          {item.kind === "event" ? (
            // Flyers carry their own type: show them whole on a blur of themselves.
            <Image
              className={styles["inspectorBackdrop"]}
              src={item.image.src}
              alt=""
              aria-hidden
              fill
              sizes="120px"
            />
          ) : null}
          <Image src={item.image.src} alt={item.image.alt} fill sizes="420px" />
        </div>
      ) : null}

      <div className={styles["inspectorBody"]}>
        <m.h2
          layoutId={reduce ? undefined : `map-result-title-${item.id}`}
          transition={TITLE_SPRING}
          dir="auto"
        >
          {item.title}
        </m.h2>
        <p className={styles["inspectorMeta"]}>
          <span>{formatInspectorFact(primaryFact)}</span>
          <span aria-hidden>·</span>
          <span>{item.freshnessLabel}</span>
        </p>
        <p className={styles["summary"]}>{sentenceCase(item.summary)}</p>

        {organizationDetailPath ? (
          <Link
            href={organizationDetailPath}
            className={styles["locationDisclosure"]}
            aria-label={`View Organization details for ${item.title}`}
          >
            {locationDetails}
          </Link>
        ) : item.detailPath && !item.openings ? (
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
            <OpeningPreview openings={item.openings} employer={item.title} />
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
            <ButtonLink
              variant="continuation"
              size="lg"
              // Counted through /go/ when the item has a detail page; the real
              // URL stays on the link for analytics and inspection.
              href={
                (item.detailPath && outboundPathForDetail(item.detailPath)) ||
                item.sourceUrl
              }
              data-outbound-url={item.sourceUrl}
              target="_blank"
              rel="noreferrer nofollow"
              className={styles["sourceAction"]}
            >
              <span>{item.kind === "job" ? "Apply" : "Continue to host"}</span>
              <ArrowSquareOut aria-hidden />
            </ButtonLink>
          ) : null}
        </div>

        <Button
          type="button"
          variant="ghost"
          size="content"
          className={styles["saveAction"]}
          aria-pressed={saved}
          onClick={onSave}
        >
          {saved ? <Check aria-hidden /> : <BookmarkSimple aria-hidden />}
          {saved ? "Saved for later" : "Save for later"}
        </Button>
      </div>
    </m.aside>
  );
}

export function PublicMapShell({
  field: liveField,
  nowIso = new Date().toISOString(),
  liveClock = false,
  browseLinks = [],
  browseLabel = "Browse",
  questions = [],
}: {
  field: PublicMapFieldProjection;
  nowIso?: string;
  liveClock?: boolean;
  /** Crawlable links listed after the results, such as event topic pages. */
  browseLinks?: readonly { href: string; label: string }[];
  browseLabel?: string;
  /** Answers the page's FAQPage structured data repeats word for word. */
  questions?: readonly MapQuestion[];
}) {
  // Development only: `?data=worst|empty|one|huge` swaps in stressData.ts.
  const stress = useStressDataset();
  const field = useMemo(
    () =>
      // The NODE_ENV check is replaced at build time, so production bundles
      // drop the fixtures entirely.
      process.env.NODE_ENV !== "production" && stress
        ? stressField(liveField, stress)
        : liveField,
    [stress, liveField],
  );
  const stressRef = useRef({ stress, field });
  useEffect(() => {
    stressRef.current = { stress, field };
  }, [stress, field]);
  const items = field.data.items;
  const pathname = usePathname();
  const mapUrl = usePublicMapUrl(pathname);
  const { view, write: writeMapUrl } = mapUrl;
  const [hydrated, setHydrated] = useState(false);
  const layers = view.layers;
  const query = view.query;
  const selectedId = view.selectedId;
  const deferredQuery = useDeferredValue(query);
  const search = useMapSearch();
  const workspaceRef = useRef<HTMLElement>(null);
  const occludedLeft = useMapOcclusion(workspaceRef);
  const [displayMode, setDisplayMode] = useState<"split" | "list" | "map">(
    "split",
  );
  const [eventTimeScope, setEventTimeScope] =
    useState<EventTimeScope>("upcoming");
  const [jobOrder, setJobOrder] = useState<JobOrder>("nearby");
  const [eventOrder, setEventOrder] = useState<EventOrder>("soonest");
  const [now, setNow] = useState(() => new Date(nowIso));
  const [detailsOpen, setDetailsOpen] = useState(Boolean(selectedId));
  // A new selection resets the details during render, not an effect later.
  const [detailsSelectedId, setDetailsSelectedId] = useState(selectedId);
  if (detailsSelectedId !== selectedId) {
    setDetailsSelectedId(selectedId);
    setDetailsOpen(Boolean(selectedId));
  }
  const [inspectorProjection, setInspectorProjection] =
    useState<PublicMapObjectInspectorProjection | null>(null);
  const [inspectorState, setInspectorState] = useState<
    "idle" | "loading" | "error"
  >("idle");
  const [inspectorRetry, setInspectorRetry] = useState(0);
  const inspectorCacheRef = useRef(
    new Map<string, PublicMapObjectInspectorProjection>(),
  );
  const inspectorRequestsRef = useRef(
    new Map<string, Promise<PublicMapObjectInspectorProjection>>(),
  );
  // One request per item, shared by the tap that opens it and the press or
  // focus that came just before, so details start loading before the click.
  // A failed request is forgotten, so Try again asks once more.
  const loadInspector = useCallback((id: string) => {
    const pending = inspectorRequestsRef.current.get(id);
    if (pending) {
      return pending;
    }
    const fixture =
      process.env.NODE_ENV !== "production" && stressRef.current.stress
        ? stressInspector(stressRef.current.field, stressRef.current.stress, id)
        : null;
    if (fixture) {
      inspectorCacheRef.current.set(id, fixture);
      return Promise.resolve(fixture);
    }
    const request = fetch(`/api/map/objects/${encodeURIComponent(id)}`, {
      headers: { Accept: "application/json" },
    }).then(async (response) => {
      if (!response.ok) {
        throw new Error("Object Inspector unavailable");
      }
      const value: unknown = await response.json();
      if (
        !isPublicMapObjectInspectorProjection(value) ||
        value.data.item.id !== id
      ) {
        throw new Error("Invalid Object Inspector projection");
      }
      inspectorCacheRef.current.set(id, value);
      return value;
    });
    request.catch(() => inspectorRequestsRef.current.delete(id));
    inspectorRequestsRef.current.set(id, request);
    return request;
  }, []);
  const prefetchInspector = useCallback(
    (id: string) => {
      if (!inspectorCacheRef.current.has(id)) {
        // The open that follows reports any failure; a warm-up has no screen.
        loadInspector(id).catch(() => undefined);
      }
    },
    [loadInspector],
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [viewportBounds, setViewportBounds] = useState<PublicMapBounds | null>(
    null,
  );
  const [mapState, setMapState] = useState<"loading" | "ready" | "unavailable">(
    "loading",
  );
  const mountMap = useMapMountWhenIdle();
  const [randomOrder, setRandomOrder] = useState<ReadonlyMap<string, number>>(
    () => new Map(),
  );
  const inspectorRef = useRef<HTMLElement>(null);
  const selectionOriginRef = useRef<HTMLElement | null>(null);
  const saves = useSaved();
  const { saved, press: pressSave } = saves;
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const saveExplainedRef = useRef(false);
  async function saveItem(id: string) {
    const title = items.find((item) => item.id === id)?.title ?? "It";
    const outcome = await pressSave(id, title);
    if (outcome === "account") {
      setSaveNotice("Saved to your account.");
    } else if (outcome === "session") {
      setSaveNotice("Saved for this visit. Browser storage is unavailable.");
    } else if (
      outcome === "device" &&
      saved.size === 0 &&
      !saveExplainedRef.current
    ) {
      saveExplainedRef.current = true;
      setSaveNotice("Kept in this browser. Find it in Saved later.");
    }
  }
  useEffect(() => {
    if (!saveNotice) {
      return;
    }
    const timer = window.setTimeout(() => setSaveNotice(null), 6500);
    return () => window.clearTimeout(timer);
  }, [saveNotice]);
  const handleMapReady = useCallback(() => setMapState("ready"), []);
  const handleMapUnavailable = useCallback(
    () => setMapState("unavailable"),
    [],
  );

  useEffect(() => {
    setHydrated(true);
  }, []);

  // The address asks: a shared /map?q= link, and every search from the bar
  // at the foot, which writes ?q= without a reload. The server renders the
  // unfiltered board, so the browser asks once per new ?q=; the next one
  // refines this one ("what about ones with no degree?"), and an empty
  // search starts the conversation over.
  const askedQueryRef = useRef<string | null>(null);
  const searchAsk = search.ask;
  const searchClear = search.clear;
  useEffect(() => {
    const text = query.trim();
    if (!hydrated || askedQueryRef.current === text) {
      return;
    }
    askedQueryRef.current = text;
    if (text) {
      searchAsk(text, layers);
    } else {
      searchClear();
    }
  }, [hydrated, layers, query, searchAsk, searchClear]);

  useEffect(() => {
    let interval: number | undefined;
    const syncVisibility = () => {
      window.clearInterval(interval);
      if (document.visibilityState === "hidden") {
        return;
      }
      if (liveClock) {
        setNow(new Date());
      }
      interval = window.setInterval(() => setNow(new Date()), 60_000);
    };
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, [liveClock]);

  useEffect(() => {
    setRandomOrder(new Map(shuffledIds(items).map((id, index) => [id, index])));
  }, [items]);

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

    let current = true;
    setInspectorProjection(null);
    setInspectorState("loading");
    loadInspector(selectedId)
      .then((value) => {
        if (!current) {
          return;
        }
        setInspectorProjection(value);
        setInspectorState("idle");
      })
      .catch(() => {
        if (current) {
          setInspectorState("error");
        }
      });
    return () => {
      current = false;
    };
  }, [detailsOpen, inspectorRetry, loadInspector, selectedId]);

  useEffect(() => {
    if (detailsOpen && inspectorProjection?.data.item.id === selectedId) {
      inspectorRef.current?.focus({ preventScroll: true });
    }
  }, [detailsOpen, inspectorProjection, selectedId]);

  // An answer stays while the next one loads; an empty search shows the map.
  const answer =
    search.state.status === "idle" || !query.trim() ? null : search.state;
  // Each new answer starts at its filters, not wherever the last one was read.
  const answerListRef = useRef<HTMLDivElement>(null);
  const answerStatus = answer?.status;
  useEffect(() => {
    if (answerStatus === "loading" && answerListRef.current) {
      answerListRef.current.scrollTop = 0;
      // On phones the whole results rail scrolls rather than the list.
      if (answerListRef.current.parentElement) {
        answerListRef.current.parentElement.scrollTop = 0;
      }
    }
  }, [answerStatus]);
  // id -> openings the answer matched (0 for events), so the map counts what
  // the list counts.
  const answeredIds = useMemo(
    () =>
      answer?.status === "ready"
        ? new Map(
            answer.response.results.map((result) => [
              result.id,
              result.kind === "organization" ? result.matchingOpenings : 0,
            ]),
          )
        : null,
    [answer],
  );
  const matchedItems = useMemo(() => {
    const matches = filterPublicMapFieldItems(
      items.filter(
        (item) => item.kind !== "venue" || item.objectType === "organization",
      ),
      {
        // An answered search places its own results on the map.
        query: answeredIds ? "" : deferredQuery,
        layers,
      },
    );
    if (answeredIds) {
      return matches
        .filter((item) => answeredIds.has(item.id))
        .map((item) =>
          narrowFieldItemToOpenings(item, answeredIds.get(item.id) ?? 0),
        );
    }
    return matches;
  }, [answeredIds, deferredQuery, items, layers]);
  const eventOnly = layers.length === 1 && layers[0] === "event";
  const jobOnly = layers.length === 1 && layers[0] === "job";
  const jobsEvidenceExpired =
    jobOnly && field.data.jobsEvidence.status === "expired";
  const visibleItems = useMemo(
    () =>
      eventOnly
        ? matchedItems.filter((item) =>
            matchesEventTimeScope(item, eventTimeScope, now),
          )
        : matchedItems,
    [eventOnly, eventTimeScope, matchedItems, now],
  );
  // A URL selection remains inspectable when a time or text filter hides it.
  const selected = items.find((item) => item.id === selectedId) ?? null;
  const selectedTime = selected ? eventTimePresentation(selected, now) : null;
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
  } = useMemo(() => {
    const nearby = prioritizeNearbyItems(
      resultItems.filter((item) => isInsideBounds(item, viewportBounds)),
    );
    const nearbyIds = new Set(nearby.map((item) => item.id));
    const results =
      jobOnly && jobOrder === "builders"
        ? [...resultItems].sort(byBuilderFit)
        : [...nearby, ...resultItems.filter((item) => !nearbyIds.has(item.id))];
    const focus = eventOnly
      ? (results
          .map((item) => ({
            item,
            presentation: eventTimePresentation(item, now),
          }))
          .filter(
            ({ item, presentation }) =>
              itemGeometries(item).some(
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

    let openings = 0;
    let events = 0;
    let places = 0;
    for (const item of resultItems) {
      if (item.kind === "job") {
        openings += item.recordCount;
      } else if (item.kind === "event") {
        events += 1;
      }
      if (publicMapItemLayers(item).includes("place")) {
        places += 1;
      }
    }

    return {
      visibleResults: results,
      eventResultGroups: eventOnly
        ? groupEventResults(results, now, eventOrder)
        : [],
      temporalFocus: focus,
      openingCount: openings,
      eventCount: events,
      placeCount: places,
    };
  }, [
    eventOnly,
    eventOrder,
    jobOnly,
    jobOrder,
    now,
    resultItems,
    viewportBounds,
  ]);
  const activeLens =
    layers.length === LAYERS.length
      ? "all"
      : layers.length === 1
        ? (layers[0] ?? "")
        : "";
  const mixedResultGroups = useMemo(
    () => groupMixedResults(visibleResults),
    [visibleResults],
  );
  const resultCountLabel =
    answer?.status === "ready"
      ? answeredCountLabel(answer.response.results)
      : answer
        ? ""
        : layers.length === 1 && layers[0] === "job" && query.trim()
          ? // Matching is by employer until the question is asked, so an
            // opening count would claim every opening an employer has.
            `${countLabel(resultItems.length, "organization")} match`
          : layers.length === 1 && layers[0] === "job"
            ? `${countLabel(openingCount, "opening")} · ${countLabel(resultItems.length, "organization")}`
            : layers.length === 1 && layers[0] === "event"
              ? `${countLabel(eventCount, "event")} on the map`
              : layers.length === 1 && layers[0] === "place"
                ? countLabel(placeCount, "verified place")
                : `${[
                    openingCount ? countLabel(openingCount, "job") : null,
                    eventCount ? countLabel(eventCount, "event") : null,
                  ]
                    .filter((value): value is string => Boolean(value))
                    .join(" · ")} on the map`;

  const syncUrl = useCallback(
    (next: {
      query?: string;
      layers?: PublicMapLayer[];
      selectedId?: string | null;
    }) => {
      if (window.location.pathname !== MAP_PATH) {
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const nextQuery = next.query === undefined ? query : next.query;
      const nextLayers = next.layers ?? layers;
      const nextSelected =
        next.selectedId === undefined ? selectedId : next.selectedId;
      // Jobs and events as lists live at /jobs and /events; on the map
      // they stay at /map?layers=job and /map?layers=event.
      const nextPath = MAP_PATH;
      if (nextQuery.trim()) {
        params.set("q", nextQuery.slice(0, 240));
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
      const destination = new URL(window.location.href);
      destination.pathname = nextPath;
      destination.search = params.toString();
      writeMapUrl(destination, "replace");
    },
    [layers, query, selectedId, writeMapUrl],
  );

  function clearSearch() {
    syncUrl({ query: "" });
  }

  function askAgain() {
    search.ask(query, layers);
  }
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
    syncUrl({ selectedId: null });
  }, [syncUrl]);

  useEffect(() => {
    if (!selectedId) {
      return;
    }
    const dismissOnEscape = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        event.key === "Escape" &&
        target instanceof HTMLElement &&
        target.closest(
          "[data-bp-map-stage], [data-bp-map-inspector], [data-map-item-id]",
        )
      ) {
        event.preventDefault();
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
    syncUrl({ layers: next });
  }

  function showAllLayers() {
    const next = LAYERS.map(({ id }) => id);
    syncUrl({ layers: next });
  }

  // Rows get stable callbacks that always reach the latest handlers.
  const rowActionsRef = useRef({ select: selectItem, save: saveItem });
  useEffect(() => {
    rowActionsRef.current = { select: selectItem, save: saveItem };
  });
  const selectRow = useCallback(
    (id: string) => rowActionsRef.current.select(id),
    [],
  );
  const saveRow = useCallback((id: string) => {
    void rowActionsRef.current.save(id);
  }, []);
  const hoverRow = useCallback(
    (id: string, hovered: boolean) => setHoveredId(hovered ? id : null),
    [],
  );
  const timePresentations = useMemo(
    () =>
      new Map(
        visibleResults.map((item) => [
          item.id,
          eventTimePresentation(item, now),
        ]),
      ),
    [now, visibleResults],
  );

  const renderResultRow = (item: PublicMapFieldItem) => (
    <ResultRow
      key={item.id}
      item={item}
      timePresentation={
        timePresentations.get(item.id) ?? eventTimePresentation(item, now)
      }
      active={item.id === selectedId}
      saved={saved.has(item.id)}
      hovered={hoveredId === item.id}
      hydrated={hydrated}
      onSelect={selectRow}
      onIntent={prefetchInspector}
      onSave={saveRow}
      onHover={hoverRow}
    />
  );
  const renderResultRows = (items: readonly PublicMapFieldItem[]) =>
    (hydrated ? items : firstPaintRows(items)).map(renderResultRow);
  // The canvas diffs markers by identity; hovering must not hand it new props.
  const canvasItems = useMemo(
    () =>
      selected && !visibleItems.includes(selected)
        ? [...visibleItems, selected]
        : visibleItems,
    [selected, visibleItems],
  );
  const canvasTemporalFocus = useMemo(
    () =>
      temporalFocus?.presentation?.markerLabel &&
      (temporalFocus.presentation.state === "happening" ||
        temporalFocus.presentation.state === "soon")
        ? {
            id: temporalFocus.item.id,
            state: temporalFocus.presentation.state,
            label: temporalFocus.presentation.markerLabel,
            progress: temporalFocus.presentation.countdownProgress,
          }
        : null,
    [temporalFocus],
  );

  return (
    <Field
      as="div"
      className={cn(styles["shell"], "bp-system")}
      data-bp-map-shell
      data-lens={activeLens}
      data-display={displayMode}
      data-hydrated={hydrated ? "true" : undefined}
      data-map-state={mapState}
      aria-busy={mapState === "loading"}
    >
      <a href="#map-results" className={styles["skipLink"]}>
        Skip to results
      </a>

      <aside
        ref={workspaceRef}
        className={styles["workspacePanel"]}
        aria-label="Buffalo map controls and results"
      >
        <section
          className={styles["resultsRail"]}
          id="map-results"
          aria-label="Local results"
          data-result-state={visibleResults.length ? "ready" : "empty"}
          data-answered={answer ? "true" : undefined}
          tabIndex={-1}
        >
          <>
            <div className={styles["panelNotices"]}>
              {saveNotice ? null : <DeviceSavesOffer saves={saves} />}
              {saveNotice ? (
                <div
                  className={styles["saveNotice"]}
                  role="status"
                  aria-label="Save confirmation"
                >
                  {saveNotice}
                </div>
              ) : null}
            </div>
            <header className={styles["discoveryHeading"]}>
              <h1>
                {activeLens === "job"
                  ? "Jobs in Buffalo"
                  : activeLens === "event"
                    ? "Events in Buffalo"
                    : activeLens === "place"
                      ? "Places to go"
                      : "Explore Buffalo"}
              </h1>
              {/* The live count is the title's summary, as on every Index
                    page; an empty list says why below instead. */}
              {visibleResults.length && !answer ? (
                <p>{resultCountLabel}</p>
              ) : null}
            </header>
            <p className={styles["srOnly"]} aria-live="polite">
              {resultCountLabel}
            </p>
            <div className={styles["lensBar"]}>
              <nav id="map-layer-controls" aria-label="Map lenses">
                <SegmentedControl
                  label="Visible map results"
                  options={MAP_LENSES}
                  value={activeLens}
                  onValueChange={(value) => {
                    if (value === "all") {
                      showAllLayers();
                      return;
                    }
                    if (
                      value === "job" ||
                      value === "event" ||
                      value === "place"
                    ) {
                      showLayer(value);
                    }
                  }}
                />
              </nav>
            </div>
            {eventOnly ? (
              <div className={styles["lensOptionRow"]}>
                <SegmentedControl
                  label="Event time"
                  options={EVENT_TIME_OPTIONS}
                  value={eventTimeScope}
                  onValueChange={setEventTimeScope}
                />
              </div>
            ) : null}
            <div className={styles["resultToolbar"]}>
              {/* The count sits under the title; this row holds only how the
                    list is ordered and laid out. */}
              {/* Order is secondary to what is shown, so it is one compact
                    menu beside the count rather than another row. */}
              {jobOnly && !answer && visibleResults.length > 0 ? (
                <NativeSelect
                  aria-label="Order openings"
                  className={styles["orderSelect"]}
                  value={jobOrder}
                  onChange={(event) =>
                    setJobOrder(
                      JOB_ORDER_OPTIONS.find(
                        (option) => option.value === event.target.value,
                      )?.value ?? "nearby",
                    )
                  }
                >
                  {JOB_ORDER_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </NativeSelect>
              ) : null}
              {eventOnly && !answer && visibleResults.length > 0 ? (
                <NativeSelect
                  aria-label="Order events"
                  className={styles["orderSelect"]}
                  value={eventOrder}
                  onChange={(event) =>
                    setEventOrder(
                      EVENT_ORDER_OPTIONS.find(
                        (option) => option.value === event.target.value,
                      )?.value ?? "soonest",
                    )
                  }
                >
                  {EVENT_ORDER_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </NativeSelect>
              ) : null}
              <SegmentedControl
                label="Discovery layout"
                className={styles["viewControls"] ?? ""}
                options={DISPLAY_MODES}
                value={displayMode}
                onValueChange={setDisplayMode}
              />
            </div>
            {answer ? (
              <div className={styles["resultsList"]} ref={answerListRef}>
                <MapSearchResults
                  state={answer}
                  layers={layers}
                  selectedId={selectedId}
                  onSelect={selectItem}
                  onClarify={search.clarify}
                  onRemove={search.remove}
                  onRetry={askAgain}
                />
              </div>
            ) : visibleResults.length ? (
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
                      <ol>{renderResultRows(group.items)}</ol>
                    </section>
                  ))
                ) : layers.length === LAYERS.length ? (
                  mixedResultGroups.map((group) => (
                    <section
                      key={group.id}
                      className={styles["mixedResultGroup"]}
                      aria-labelledby={`mixed-results-${group.id}`}
                    >
                      <header className={styles["mixedResultGroupHeading"]}>
                        <h2 id={`mixed-results-${group.id}`}>{group.label}</h2>
                        <span>
                          {group.items.length.toLocaleString("en-US")}
                        </span>
                      </header>
                      <ol>{renderResultRows(group.items)}</ol>
                    </section>
                  ))
                ) : (
                  <ol>{renderResultRows(visibleResults)}</ol>
                )}
                {browseLinks.length > 0 ? (
                  <nav aria-label={browseLabel} className={styles["siteLinks"]}>
                    {browseLinks.map((link) => (
                      <Link key={link.href} href={link.href}>
                        {link.label}
                      </Link>
                    ))}
                  </nav>
                ) : null}
                {questions.length > 0 ? (
                  <section
                    aria-labelledby="map-questions"
                    className={styles["mapQuestions"]}
                  >
                    <h2 id="map-questions">Questions</h2>
                    <dl>
                      {questions.map((entry) => (
                        <div key={entry.question}>
                          <dt>{entry.question}</dt>
                          <dd>{entry.answer}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                ) : null}
                <nav
                  aria-label="About Buffalo Projects"
                  className={styles["siteLinks"]}
                >
                  {MAP_SITE_LINKS.map((link) => (
                    <Link key={link.href} href={link.href}>
                      {link.label}
                    </Link>
                  ))}
                </nav>
              </div>
            ) : (
              <div
                className={styles["emptyState"]}
                role="status"
                aria-live="polite"
              >
                <Compass aria-hidden />
                <strong>
                  {jobsEvidenceExpired
                    ? "Job source checks are out of date."
                    : eventOnly
                      ? eventScopeEmptyCopy(eventTimeScope, query).title
                      : emptyCopy(layers, query)}
                </strong>
                <p>
                  {jobsEvidenceExpired
                    ? pausedJobsCopy(field.data.jobsEvidence.checkedAt)
                    : eventOnly
                      ? eventScopeEmptyCopy(eventTimeScope, query).detail
                      : query.trim()
                        ? "Try a shorter phrase or clear the search."
                        : "Sources are checked every day."}
                </p>
                {/* One way forward from an empty list, never a dead end. */}
                {query.trim() ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={clearSearch}
                  >
                    Clear the search
                  </Button>
                ) : eventOnly && eventTimeScope !== "upcoming" ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setEventTimeScope("upcoming")}
                  >
                    Show upcoming events
                  </Button>
                ) : jobOnly ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => showLayer("event")}
                  >
                    See events instead
                  </Button>
                ) : null}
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
          {mountMap ? (
            <PublicMapCanvas
              items={canvasItems}
              temporalFocus={canvasTemporalFocus}
              selectedId={selectedId}
              detailsOpen={detailsOpen}
              hoveredId={hoveredId}
              onSelect={selectItem}
              onOpenDetails={openDetails}
              onClearSelection={clearSelection}
              onHover={setHoveredId}
              onReady={handleMapReady}
              onUnavailable={handleMapUnavailable}
              onViewportChange={setViewportBounds}
              occludedLeft={occludedLeft}
            />
          ) : null}
        </div>
        <div className={styles["mapAtmosphere"]} aria-hidden />
        <div className={styles["mapContext"]}>
          <MapPin aria-hidden />
          <span>Buffalo & Western New York</span>
        </div>
        {mapState === "loading" ? (
          <div className={styles["mapStatus"]}>
            <RocketLoader compact message="Loading the public map" />
          </div>
        ) : null}
        {mapState === "unavailable" ? (
          <div className={styles["mapUnavailable"]} role="alert">
            <MapTrifold aria-hidden />
            <strong>The map could not load.</strong>
            <span>Every result is still available in the list.</span>
          </div>
        ) : null}
      </Frame>

      <Button
        variant="primary"
        size="lg"
        className={styles["mobileViewToggle"]}
        onClick={() => setDisplayMode(displayMode === "map" ? "list" : "map")}
      >
        <MapTrifold aria-hidden />
        {displayMode === "map" ? "Show results" : "Show map"}
      </Button>
      <AnimatePresence initial={false}>
        {selected &&
        detailsOpen &&
        inspectorProjection?.data.item.id === selected.id ? (
          <Inspector
            key={selected.id}
            item={inspectorProjection.data.item}
            groupPosition={Math.max(selectedGroupPosition, 0)}
            groupCount={selectedGroup.length}
            onPrevious={() => moveWithinSelectedGroup(-1)}
            onNext={() => moveWithinSelectedGroup(1)}
            saved={saved.has(selected.id)}
            onSave={() => {
              void saveItem(selected.id);
            }}
            onClose={closeInspector}
            inspectorRef={inspectorRef}
          />
        ) : null}
      </AnimatePresence>
      {selected &&
      detailsOpen &&
      inspectorProjection?.data.item.id !== selected.id ? (
        <SystemInspector
          ref={inspectorRef}
          className={styles["inspector"]}
          data-bp-map-inspector
          data-inspector-state={
            inspectorState === "error" ? "error" : "loading"
          }
          aria-label={`${selected.title} details`}
          aria-busy={inspectorState !== "error"}
          tabIndex={-1}
        >
          <div className={styles["inspectorTopline"]}>
            <span>{itemKindLabel(selected)}</span>
            <Tooltip label="Close details">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={closeInspector}
                aria-label="Close details"
              >
                <X aria-hidden />
              </Button>
            </Tooltip>
          </div>
          {/* What the list already knows shows at once; the source-backed
              details fill in under it. */}
          <div className={styles["inspectorBody"]}>
            <h2>{selected.title}</h2>
            <p className={styles["inspectorMeta"]}>
              {selectedTime ? (
                <span>{selectedTime.exactLabel}</span>
              ) : selected.objectType === "organization" &&
                selected.recordCount > 0 ? (
                <span>
                  {selected.recordCount.toLocaleString("en-US")}{" "}
                  {selected.recordCount === 1 ? "open role" : "open roles"}
                </span>
              ) : null}
              {selectedTime ||
              (selected.objectType === "organization" &&
                selected.recordCount > 0) ? (
                <span aria-hidden>·</span>
              ) : null}
              <span>{selected.locationLabel}</span>
            </p>
            {inspectorState === "error" ? (
              <>
                <p role="alert">Details could not be loaded.</p>
                <Button
                  type="button"
                  variant="primary"
                  size="content"
                  className={styles["sourceAction"]}
                  onClick={() => setInspectorRetry((value) => value + 1)}
                >
                  Try again
                </Button>
              </>
            ) : (
              <div className={styles["inspectorLoading"]} role="status">
                <span className={styles["srOnly"]}>
                  Loading source-backed details…
                </span>
                <span
                  className={styles["inspectorLoadingLine"]}
                  aria-hidden="true"
                />
                <span
                  className={styles["inspectorLoadingLine"]}
                  aria-hidden="true"
                />
              </div>
            )}
          </div>
        </SystemInspector>
      ) : null}
      <StressDataToggle />
    </Field>
  );
}
