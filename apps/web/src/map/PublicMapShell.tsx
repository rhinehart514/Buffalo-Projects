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

import {
  eventTimePresentation,
  groupEventResults,
  matchesEventTimeScope,
  type EventTimePresentation,
  type EventOrder,
  type EventTimeScope,
} from "./eventPresentation";
import { itemGeometries, mapGeometryLocationKey } from "./geometryValues";
import type { MapQuestion } from "./mapQuestions";
import { MapSearchResults } from "./MapSearchResults";
import { OpeningNightCard } from "./OpeningNightCard";
import { OpeningPreview } from "./OpeningPreview";
import {
  filterPublicMapFieldItems,
  isPublicMapObjectInspectorProjection,
  narrowFieldItemToOpenings,
  type PublicMapFieldProjection,
  type PublicMapObjectInspectorProjection,
} from "./projections";
import styles from "./PublicMapShell.module.css";
import { RotatingSearchHint } from "./RotatingSearchHint";
import type { PublicSearchResponse } from "./searchContract";
import { SearchSuggestions, suggestionText } from "./SearchSuggestions";
import { stressField, stressInspector } from "./stressData";
import { StressDataToggle, useStressDataset } from "./StressDataToggle";
import { searchSuggestions, type SearchSuggestion } from "./suggestSearches";
import type {
  PublicMapBounds,
  PublicMapFieldItem,
  PublicMapItem,
  PublicMapLayer,
} from "./types";
import { useMapIntroduction } from "./useMapIntroduction";
import { useMapMountWhenIdle } from "./useMapMountWhenIdle";
import { useMapSearch } from "./useMapSearch";
import { usePublicMapUrl } from "./usePublicMapUrl";
import { useRecentSearches } from "./useRecentSearches";
import { useSavedMapItems } from "./useSavedMapItems";
import { useSearchDemandBeacon } from "./useSearchDemandBeacon";
import { publicMapItemLayers, readPublicMapView } from "./view";

import { SaveSearchButton } from "@/alerts/SaveSearchButton";
import { Link } from "@/components/common/Link";
import {
  Field,
  Frame,
  Inspector as SystemInspector,
} from "@/components/composition/SystemComposition";
import { MAP_SITE_LINKS } from "@/components/public/publicNavigation";
import { PublicShellNav } from "@/components/public/PublicShellNav";
import { RocketLoader } from "@/components/status/RocketLoader";
import { Autocomplete } from "@/components/ui/Autocomplete";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { monogram } from "@/components/ui/Mark";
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
  MagnifyingGlass,
  MapPin,
  MapTrifold,
  X,
} from "@/icons";
import { boardDate } from "@/incubator/night";
import { OPENING_NIGHT, openingNightPhase } from "@/incubator/openingNight";
import { outboundPathForDetail } from "@/lib/outboundLinks";
import { cn } from "@/lib/utils";
import { DURATION, EASE } from "@/tokens/foundations";

const PublicMapCanvas = dynamic(
  () => import("./PublicMapCanvas").then((module) => module.PublicMapCanvas),
  { ssr: false },
);

const MapIntroduction = dynamic(
  () => import("./MapIntroduction").then((module) => module.MapIntroduction),
  {
    loading: () => (
      <p className={styles["panelLoading"]} role="status">
        Loading what’s new…
      </p>
    ),
  },
);
const CohortsIntroduction = dynamic(
  () =>
    import("./CohortsIntroduction").then(
      (module) => module.CohortsIntroduction,
    ),
  {
    loading: () => (
      <p className={styles["panelLoading"]} role="status">
        Loading Tuesday nights…
      </p>
    ),
  },
);

const LAYERS: ReadonlyArray<{
  id: PublicMapLayer;
  label: string;
}> = [
  { id: "job", label: "Jobs" },
  { id: "event", label: "Events" },
  { id: "place", label: "Places" },
];

const MAP_LENSES = [
  { value: "all", label: "All" },
  ...LAYERS.filter(({ id }) => id !== "place").map(({ id, label }) => ({
    value: id,
    label,
  })),
  { value: "cohorts", label: "Tuesday nights" },
] as const;

interface GuestImportOutcome {
  imported: number;
  alreadySaved: number;
  unavailable: number;
  failed: number;
}

/** "1 event", "1,284 events": every count on the Map reads through this. */
function countLabel(
  count: number,
  singular: string,
  plural = `${singular}s`,
): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`;
}

function guestImportOutcomeCopy(outcome: GuestImportOutcome): string {
  const copy: string[] = [];
  if (outcome.imported > 0) {
    copy.push(
      `${countLabel(outcome.imported, "saved item")} added to your account`,
    );
  }
  if (outcome.alreadySaved > 0) {
    copy.push(
      `${countLabel(outcome.alreadySaved, "saved item")} already in your account`,
    );
  }
  if (outcome.unavailable > 0) {
    copy.push(
      `${countLabel(outcome.unavailable, "saved item")} kept in this browser because current details are unavailable`,
    );
  }
  if (outcome.failed > 0) {
    copy.push(
      `${countLabel(outcome.failed, "saved item")} could not be added. Try again`,
    );
  }
  return copy.length ? `${copy.join(". ")}.` : "No saved items were added.";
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
  { value: "nearby", label: "Nearby" },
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
  if (item.id === OPENING_NIGHT.mapItemId) {
    return "Buffalo Projects event";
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

function savedEmptyCopy(layers: readonly PublicMapLayer[]): string {
  if (layers.length === 1 && layers[0] === "job") {
    return "No saved openings in this view.";
  }
  if (layers.length === 1 && layers[0] === "event") {
    return "No saved events in this view.";
  }
  return "Nothing saved in these layers yet.";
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
      attributeFilter: ["data-display", "hidden", "data-introduction"],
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
  accountSaves = false,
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
  accountSaves?: boolean;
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
  // A row without a logo or flyer keeps the column with its host's letters,
  // so every title in the list starts on one edge, and a row whose image
  // failed never slides its text 64px left after it had painted.
  const lettered = !markerImage;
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
    "data-has-image": Boolean(markerImage) || lettered,
    "aria-current": active ? ("true" as const) : undefined,
  };
  const rowContent = (
    <>
      {markerImage ? (
        <span
          className={styles["resultIdentity"]}
          data-kind={item.kind}
          aria-hidden="true"
        >
          <Image
            src={markerImage.src}
            alt=""
            width={42}
            height={42}
            sizes="42px"
            onError={() => setFailedImage(markerImage.src)}
          />
        </span>
      ) : lettered ? (
        <span
          className={styles["resultIdentity"]}
          data-kind={item.kind}
          data-letters
          aria-hidden="true"
        >
          {/* An event's host line reads "Hosted by …", so its letters would
              say nothing; it takes the calendar mark instead. */}
          {item.kind === "event" && item.objectType !== "organization" ? (
            <Calendar weight="light" />
          ) : (
            monogram(item.title)
          )}
        </span>
      ) : null}
      <span className={styles["resultCopy"]}>
        {/* The lens or group heading already says what each row is; only
            our own event is marked, so it is never mistaken for a listing. */}
        {item.id === OPENING_NIGHT.mapItemId ? (
          <span className={styles["resultKind"]}>{itemKindLabel(item)}</span>
        ) : null}
        <m.strong
          // Only the row a person is pointing at or has open can morph into
          // the inspector. Tagging every row makes Motion measure the whole
          // list on each render, which forces layout on hover and hydration.
          layoutId={
            reduce || !(active || hovered)
              ? undefined
              : `map-result-title-${item.id}`
          }
          transition={TITLE_SPRING}
          dir="auto"
        >
          {item.title}
        </m.strong>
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
            <MapPin aria-hidden weight={hasAddress ? "fill" : "light"} />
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
          saved
            ? accountSaves
              ? `Open follow-up for ${item.title}`
              : `Remove ${item.title} from saved`
            : `Save ${item.title}`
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
  accountSaves = false,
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
  accountSaves?: boolean;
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
          {saved
            ? accountSaves
              ? "Open saved item"
              : "Saved for later"
            : "Save for later"}
        </Button>
      </div>
    </m.aside>
  );
}

export function PublicMapShell({
  field: liveField,
  builders = false,
  nowIso = new Date().toISOString(),
  liveClock = false,
  browseLinks = [],
  browseLabel = "Browse",
  questions = [],
}: {
  field: PublicMapFieldProjection;
  /** Builder pages are public (PUBLIC_PROFILES_OPEN), so Builders is a place. */
  builders?: boolean;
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
  const { view, params, write: writeMapUrl } = mapUrl;
  const [hydrated, setHydrated] = useState(false);
  const cohortsOpen = params.has("cohorts");
  const layers = view.layers;
  const query = view.query;
  const selectedId = view.selectedId;
  const [composerFocused, setComposerFocused] = useState(false);
  const recentSearches = useRecentSearches();
  // -1: nothing chosen yet, so Enter asks exactly what was typed.
  const [suggestionsDismissed, setSuggestionsDismissed] = useState(false);
  const deferredQuery = useDeferredValue(query);
  const search = useMapSearch();
  const savedOnly = params.has("saved") && !cohortsOpen;

  function setMapPanel(panel: "cohorts" | "saved" | null) {
    const url = new URL(window.location.href);
    url.searchParams.delete("cohorts");
    url.searchParams.delete("saved");
    if (panel) {
      url.searchParams.set(panel, "1");
    }
    setDetailsOpen(false);
    const destination = `${url.pathname}${url.search}${url.hash}`;
    if (
      destination !==
      `${window.location.pathname}${window.location.search}${window.location.hash}`
    ) {
      writeMapUrl(url, "push");
    }
  }

  function setCohortsOpen(open: boolean) {
    setMapPanel(open ? "cohorts" : null);
  }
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
  const composerRef = useRef<HTMLInputElement>(null);
  const searchFormRef = useRef<HTMLFormElement>(null);
  const selectionOriginRef = useRef<HTMLElement | null>(null);
  const {
    saved,
    toggle: toggleSaved,
    account: accountSaves,
    guestImport,
  } = useSavedMapItems();
  const introduction = useMapIntroduction(
    mapUrl.pathname === "/" && params.size === 0,
  );
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [guestImportMessage, setGuestImportMessage] = useState<string | null>(
    null,
  );
  const saveExplainedRef = useRef(false);
  async function saveItem(id: string) {
    const result = await toggleSaved(id);
    if (result === "account") {
      setSaveNotice("Saved to your collection.");
    } else if (result === "error") {
      setSaveNotice("Could not save to your account. Try again.");
    } else if (result === "session") {
      setSaveNotice("Saved for this visit. Browser storage is unavailable.");
    } else if (
      result === "saved" &&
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
  useEffect(() => {
    if (!guestImportMessage) {
      return;
    }
    const timer = window.setTimeout(() => setGuestImportMessage(null), 6500);
    return () => window.clearTimeout(timer);
  }, [guestImportMessage]);

  async function importGuestSaves() {
    if (!guestImport) {
      return;
    }
    setSaveNotice(null);
    setGuestImportMessage(null);
    const outcome = await guestImport.importAll();
    setGuestImportMessage(guestImportOutcomeCopy(outcome));
  }

  function keepGuestSavesOnDevice() {
    guestImport?.keepOnDevice();
    setGuestImportMessage(null);
  }

  function forgetUnavailableGuestSaves() {
    if (!guestImport || guestImport.unavailableCount === 0) {
      return;
    }
    const count = guestImport.unavailableCount;
    guestImport.forgetUnavailable();
    setGuestImportMessage(
      `${countLabel(count, "saved item")} removed from this browser.`,
    );
  }
  const handleMapReady = useCallback(() => setMapState("ready"), []);
  const handleMapUnavailable = useCallback(
    () => setMapState("unavailable"),
    [],
  );

  useEffect(() => {
    setHydrated(true);
  }, []);

  // A shared /jobs?q= link answers the way typing and asking does. The server
  // renders the unfiltered board, so the first browser pass asks once.
  const askedFromLinkRef = useRef(false);
  const searchAsk = search.ask;
  useEffect(() => {
    if (!hydrated || askedFromLinkRef.current) {
      return;
    }
    askedFromLinkRef.current = true;
    if (query.trim() && !savedOnly && !cohortsOpen) {
      setSuggestionsDismissed(true);
      searchAsk(query, layers);
    }
  }, [cohortsOpen, hydrated, layers, query, savedOnly, searchAsk]);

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

  // An answer stays while the person edits the next question; an empty
  // composer shows the map again without forgetting the conversation.
  const answer =
    search.state.status === "idle" || savedOnly || !query.trim()
      ? null
      : search.state;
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
  // Suggestions preview what the current lens would list for these words.
  const lensItems = useMemo(
    () =>
      filterPublicMapFieldItems(
        items.filter(
          (item) => item.kind !== "venue" || item.objectType === "organization",
        ),
        { query: "", layers },
      ),
    [items, layers],
  );
  const suggestions = useMemo(
    () => searchSuggestions(query, lensItems, recentSearches.recent),
    [lensItems, query, recentSearches.recent],
  );
  const askedThis =
    search.state.status !== "idle" && search.state.query === query.trim();
  // Typing filters the board without asking; report what settles in the box
  // so search demand sees it. An Ask records itself.
  useSearchDemandBeacon(query, layers, askedThis || savedOnly);
  const suggestionsOpen =
    composerFocused &&
    !suggestionsDismissed &&
    !askedThis &&
    suggestions.length > 0;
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
    return savedOnly ? matches.filter((item) => saved.has(item.id)) : matches;
  }, [answeredIds, deferredQuery, items, layers, saved, savedOnly]);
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
  const openingNight = items.some((item) => item.id === OPENING_NIGHT.mapItemId)
    ? openingNightPhase(now.getTime())
    : null;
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
              ? countLabel(eventCount, "event")
              : layers.length === 1 && layers[0] === "place"
                ? countLabel(placeCount, "verified place")
                : [
                    openingCount ? countLabel(openingCount, "job") : null,
                    eventCount ? countLabel(eventCount, "event") : null,
                    "Tuesday nights",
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

  function updateQuery(value: string) {
    introduction.dismiss();
    setSuggestionsDismissed(false);
    const nextQuery = value.slice(0, 240);
    syncUrl({ query: nextQuery });
  }

  function clearSearch() {
    updateQuery("");
    search.clear();
  }

  function askFor(text: string) {
    if (!text.trim()) {
      return;
    }
    introduction.dismiss();
    if (savedOnly) {
      setMapPanel(null);
    }
    setSuggestionsDismissed(true);
    recentSearches.remember(text);
    search.ask(text, layers);
  }

  function askMap() {
    askFor(query);
  }

  function pickSuggestion(suggestion: SearchSuggestion) {
    setSuggestionsDismissed(true);
    if (suggestion.kind === "item") {
      selectItem(suggestion.itemId);
      return;
    }
    updateQuery(suggestion.query);
    askFor(suggestion.query);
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
    introduction.dismiss();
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
    introduction.dismiss();
    const next = [layer];
    syncUrl({ layers: next });
  }

  function showAllLayers() {
    introduction.dismiss();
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
      accountSaves={accountSaves}
      hovered={hoveredId === item.id}
      hydrated={hydrated}
      onSelect={selectRow}
      onIntent={prefetchInspector}
      onSave={saveRow}
      onHover={hoverRow}
    />
  );
  // The canvas diffs markers by identity; hovering must not hand it new props.
  const canvasItems = useMemo(
    () =>
      introduction.open
        ? items.filter(
            (item) =>
              item.kind !== "venue" || item.objectType === "organization",
          )
        : selected && !visibleItems.includes(selected)
          ? [...visibleItems, selected]
          : visibleItems,
    [introduction.open, items, selected, visibleItems],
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
  const showOpeningNight = openingNight !== null;
  const canvasFeatured = useMemo(
    () =>
      showOpeningNight
        ? {
            id: OPENING_NIGHT.mapItemId,
            date: boardDate(OPENING_NIGHT.date),
            label: "Opening night",
          }
        : null,
    [showOpeningNight],
  );

  return (
    <Field
      as="div"
      className={cn(styles["shell"], "bp-system")}
      data-cohorts={cohortsOpen ? "true" : undefined}
      data-bp-map-shell
      data-lens={activeLens}
      data-display={displayMode}
      data-hydrated={hydrated ? "true" : undefined}
      data-map-state={mapState}
      data-introduction={introduction.open || undefined}
      aria-busy={mapState === "loading"}
    >
      <a
        href="#map-results"
        className={styles["skipLink"]}
        onClick={() => introduction.dismiss()}
      >
        Skip to results
      </a>

      <PublicShellNav
        builders={builders}
        search={
          <form
            ref={searchFormRef}
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              askMap();
            }}
          >
            <Autocomplete.Root<SearchSuggestion>
              items={suggestions}
              mode="none"
              autoHighlight
              itemToStringValue={suggestionText}
              value={query}
              onValueChange={(value, details) => {
                // A picked suggestion is handled by its own press, which
                // decides whether the words in the box change.
                if (details.reason !== "item-press") {
                  updateQuery(value);
                }
              }}
              open={suggestionsOpen}
              onOpenChange={(open) => setSuggestionsDismissed(!open)}
            >
              <MagnifyingGlass aria-hidden />
              <div
                className={styles["searchEntry"]}
                data-hint={(!query && !composerFocused) || undefined}
              >
                <Autocomplete.Input
                  ref={composerRef}
                  render={<Input type="search" />}
                  onFocus={() => {
                    setComposerFocused(true);
                    setSuggestionsDismissed(false);
                  }}
                  onBlur={() => setComposerFocused(false)}
                  placeholder="Search Buffalo"
                  aria-label="Search the Buffalo map"
                  autoComplete="off"
                />
                <RotatingSearchHint active={!query && !composerFocused} />
              </div>
              {query.trim().length >= 2 ? (
                <SaveSearchButton query={query} layers={layers} />
              ) : null}
              {query ? (
                <>
                  <Tooltip label="Ask (Enter)">
                    <Button
                      type="submit"
                      variant="ghost"
                      size="icon"
                      aria-label="Ask the Buffalo map"
                    >
                      <ArrowRight aria-hidden />
                    </Button>
                  </Tooltip>
                  <Tooltip label="Clear search">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={clearSearch}
                      aria-label="Clear map search"
                    >
                      <X aria-hidden />
                    </Button>
                  </Tooltip>
                </>
              ) : (
                <kbd aria-hidden>⌘ K</kbd>
              )}
              {suggestionsOpen ? (
                <SearchSuggestions
                  anchor={searchFormRef}
                  query={query}
                  suggestions={suggestions}
                  onPick={pickSuggestion}
                />
              ) : null}
            </Autocomplete.Root>
          </form>
        }
        saved={
          <div className={styles["frameActions"]}>
            <Button
              type="button"
              variant="ghost"
              size="content"
              data-nav-control
              aria-pressed={savedOnly}
              aria-label={`Saved, ${countLabel(saved.size, "item")}`}
              onClick={() => {
                introduction.dismiss();
                setSaveNotice(null);
                setMapPanel(savedOnly ? null : "saved");
              }}
            >
              <BookmarkSimple
                aria-hidden
                weight={savedOnly ? "fill" : "regular"}
              />
              <span>Saved</span>
              {saved.size ? (
                <small>{saved.size.toLocaleString("en-US")}</small>
              ) : null}
            </Button>

            {guestImport && !saveNotice ? (
              <div
                className={[
                  styles["saveNotice"],
                  styles["saveImportNotice"],
                ].join(" ")}
                role="region"
                aria-label="Browser saved items"
                data-import-status={guestImport.status}
              >
                <strong>
                  {guestImport.count.toLocaleString("en-US")} saved on this
                  browser
                </strong>
                <p>
                  Add them to your account so they are available wherever you
                  sign in.
                </p>
                {guestImportMessage ? (
                  <p role="status" aria-live="polite">
                    {guestImportMessage}
                  </p>
                ) : guestImport.status === "importing" ? (
                  <p role="status" aria-live="polite">
                    Adding saved items to your account…
                  </p>
                ) : null}
                <div className={styles["saveImportActions"]}>
                  {guestImport.unavailableCount < guestImport.count ||
                  guestImport.status === "error" ? (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      status={
                        guestImport.status === "importing"
                          ? "pending"
                          : undefined
                      }
                      disabled={guestImport.status === "importing"}
                      onClick={() => void importGuestSaves()}
                    >
                      {guestImport.status === "error"
                        ? "Try again"
                        : "Add to my account"}
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={guestImport.status === "importing"}
                    onClick={keepGuestSavesOnDevice}
                  >
                    Not now
                  </Button>
                </div>
                {guestImport.unavailableCount > 0 ? (
                  <div className={styles["saveImportUnavailable"]}>
                    <p>
                      {countLabel(guestImport.unavailableCount, "saved item")}{" "}
                      cannot be added from the current map.{" "}
                      {guestImport.unavailableCount === 1
                        ? "It remains saved in this browser."
                        : "They remain saved in this browser."}
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={forgetUnavailableGuestSaves}
                    >
                      Remove from browser
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}
            {!guestImport && guestImportMessage && !saveNotice ? (
              <div
                className={[
                  styles["saveNotice"],
                  styles["saveImportResult"],
                ].join(" ")}
                role="status"
                aria-live="polite"
                aria-label="Save import result"
              >
                {guestImportMessage}
              </div>
            ) : null}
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
        }
      />

      {introduction.open ? (
        <MapIntroduction
          onCohorts={() => {
            introduction.dismiss();
            setDisplayMode("split");
            setCohortsOpen(true);
          }}
          animate={introduction.animate}
          returnFocus={composerRef}
          onDismiss={() => {
            introduction.dismiss();
            composerRef.current?.focus();
          }}
        />
      ) : null}
      <aside
        ref={workspaceRef}
        hidden={introduction.open}
        className={styles["workspacePanel"]}
        aria-label="Buffalo map controls and results"
      >
        {cohortsOpen ? (
          <CohortsIntroduction
            open
            onOpenChange={(open) => {
              setCohortsOpen(open);
              if (!open) {
                composerRef.current?.focus();
              }
            }}
          />
        ) : (
          <section
            className={styles["resultsRail"]}
            id="map-results"
            aria-label="Local results"
            data-result-state={visibleResults.length ? "ready" : "empty"}
            data-answered={answer ? "true" : undefined}
            data-saved-only={savedOnly ? "true" : undefined}
            tabIndex={-1}
          >
            <>
              <header className={styles["discoveryHeading"]}>
                <h1>
                  {savedOnly
                    ? "Saved jobs & events"
                    : activeLens === "job"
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
                      if (value === "cohorts") {
                        setDetailsOpen(false);
                        setDisplayMode("split");
                        setCohortsOpen(true);
                        return;
                      }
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
                <div
                  className={styles["viewControls"]}
                  role="group"
                  aria-label="Discovery layout"
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-pressed={displayMode === "list"}
                    onClick={() =>
                      setDisplayMode(displayMode === "list" ? "split" : "list")
                    }
                  >
                    List
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-pressed={displayMode === "map"}
                    onClick={() =>
                      setDisplayMode(displayMode === "map" ? "split" : "map")
                    }
                  >
                    Map
                  </Button>
                </div>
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
                    onRetry={askMap}
                  />
                </div>
              ) : visibleResults.length ? (
                <div className={styles["resultsList"]}>
                  {/* Inside the scroller, so the opening never crowds the
                      results out of a short window. */}
                  {openingNight && !savedOnly && !jobOnly ? (
                    <OpeningNightCard
                      phase={openingNight}
                      now={now.getTime()}
                      onLocate={() => selectItem(OPENING_NIGHT.mapItemId)}
                    />
                  ) : null}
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
                  ) : layers.length === LAYERS.length ? (
                    mixedResultGroups.map((group) => (
                      <section
                        key={group.id}
                        className={styles["mixedResultGroup"]}
                        aria-labelledby={`mixed-results-${group.id}`}
                      >
                        <header className={styles["mixedResultGroupHeading"]}>
                          <h2 id={`mixed-results-${group.id}`}>
                            {group.label}
                          </h2>
                          <span>
                            {group.items.length.toLocaleString("en-US")}
                          </span>
                        </header>
                        <ol>{group.items.map(renderResultRow)}</ol>
                      </section>
                    ))
                  ) : (
                    <ol>{visibleResults.map(renderResultRow)}</ol>
                  )}
                  {browseLinks.length > 0 ? (
                    <nav
                      aria-label={browseLabel}
                      className={styles["siteLinks"]}
                    >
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
                  <Compass aria-hidden weight="light" />
                  <strong>
                    {savedOnly
                      ? savedEmptyCopy(layers)
                      : jobsEvidenceExpired
                        ? "Job source checks are out of date."
                        : eventOnly
                          ? eventScopeEmptyCopy(eventTimeScope, query).title
                          : emptyCopy(layers, query)}
                  </strong>
                  <p>
                    {savedOnly
                      ? "Turn off Saved to return to every published result."
                      : jobsEvidenceExpired
                        ? pausedJobsCopy(field.data.jobsEvidence.checkedAt)
                        : eventOnly
                          ? eventScopeEmptyCopy(eventTimeScope, query).detail
                          : query.trim()
                            ? "Try a shorter phrase or clear the search."
                            : "Sources are checked every day."}
                  </p>
                  {/* One way forward from an empty list, never a dead end. */}
                  {!savedOnly && query.trim() ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={clearSearch}
                    >
                      Clear the search
                    </Button>
                  ) : !savedOnly &&
                    eventOnly &&
                    eventTimeScope !== "upcoming" ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setEventTimeScope("upcoming")}
                    >
                      Show upcoming events
                    </Button>
                  ) : !savedOnly && jobOnly ? (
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
        )}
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
              featured={canvasFeatured}
              selectedId={introduction.open ? null : selectedId}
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
        {!introduction.open ? (
          <div className={styles["mapContext"]}>
            <MapPin aria-hidden />
            <span>Buffalo & Western New York</span>
          </div>
        ) : null}
        {mapState === "loading" ? (
          <div className={styles["mapStatus"]}>
            <RocketLoader compact message="Loading the public map" />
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

      {!introduction.open && !cohortsOpen ? (
        <Button
          variant="primary"
          size="lg"
          className={styles["mobileViewToggle"]}
          onClick={() => setDisplayMode(displayMode === "map" ? "list" : "map")}
        >
          <MapTrifold aria-hidden />
          {displayMode === "map" ? "Show results" : "Show map"}
        </Button>
      ) : null}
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
            accountSaves={accountSaves}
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
