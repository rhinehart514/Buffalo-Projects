"use client";

import {
  AnimatePresence,
  m,
  useIsPresent,
  useReducedMotion,
} from "motion/react";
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
import { MapNavigation } from "./MapNavigation";
import {
  filterPublicMapItemOpenings,
  filterPublicMapFieldItems,
  isPublicMapObjectInspectorProjection,
  type PublicMapFieldProjection,
  type PublicMapObjectInspectorProjection,
} from "./projections";
import styles from "./PublicMapShell.module.css";
import { RotatingSearchHint } from "./RotatingSearchHint";
import type {
  PublicMapBounds,
  PublicMapFieldItem,
  PublicMapItem,
  PublicMapLayer,
} from "./types";
import { useMapIntroduction } from "./useMapIntroduction";
import { useSavedMapItems } from "./useSavedMapItems";
import { publicMapItemLayers, readPublicMapView } from "./view";

import {
  Field,
  Frame,
  Inspector as SystemInspector,
} from "@/components/composition/SystemComposition";
import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { RocketLoader } from "@/components/status/RocketLoader";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import {
  ArrowRight,
  ArrowSquareOut,
  BookmarkSimple,
  Buildings,
  CaretLeft,
  CaretRight,
  Check,
  Compass,
  MagnifyingGlass,
  MapPin,
  MapTrifold,
  X,
} from "@/icons";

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
        Loading cohorts…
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
  { value: "cohorts", label: "Cohorts" },
] as const;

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

interface MixedResultGroup {
  id: "organizations" | "openings" | "events" | "places";
  label: string;
  items: PublicMapFieldItem[];
}

interface GuestImportOutcome {
  imported: number;
  alreadySaved: number;
  unavailable: number;
  failed: number;
}

function countLabel(count: number, singular: string): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : `${singular}s`}`;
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
  accountSaves = false,
  hovered,
  onSelect,
  onSave,
  onHover,
}: {
  item: PublicMapFieldItem;
  timePresentation: EventTimePresentation | null;
  active: boolean;
  saved: boolean;
  accountSaves?: boolean;
  hovered: boolean;
  onSelect: () => void;
  onSave: () => void;
  onHover: (hovered: boolean) => void;
}) {
  const reduce = useReducedMotion();
  const geometries = itemMapGeometries(item);
  const hasAddress = geometries.some(
    (geometry) => geometry.precision === "address",
  );
  const hasOnlyAreaGeography =
    geometries.length > 0 &&
    geometries.every((geometry) => geometry.precision === "area");

  return (
    <li
      className={styles["resultItem"]}
      data-active={active || undefined}
      data-hovered={hovered || undefined}
    >
      <Button
        type="button"
        variant="ghost"
        size="content"
        className={styles["resultSelect"]}
        onClick={onSelect}
        onPointerEnter={() => onHover(true)}
        onPointerLeave={() => onHover(false)}
        onFocus={() => onHover(true)}
        onBlur={() => onHover(false)}
        data-map-item-id={item.id}
        data-has-image={Boolean(item.markerImage)}
        aria-current={active ? "true" : undefined}
      >
        {item.markerImage ? (
          <span
            className={styles["resultIdentity"]}
            data-kind={item.kind}
            aria-hidden="true"
          >
            <Image
              src={item.markerImage.src}
              alt=""
              width={42}
              height={42}
              sizes="42px"
            />
          </span>
        ) : null}
        <span className={styles["resultCopy"]}>
          <span className={styles["resultKind"]}>{itemKindLabel(item)}</span>
          <m.strong
            layoutId={reduce ? undefined : `map-result-title-${item.id}`}
            transition={{
              type: "spring",
              stiffness: 360,
              damping: 38,
              mass: 0.8,
            }}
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
          <span className={styles["resultLocation"]}>
            <MapPin aria-hidden weight={hasAddress ? "fill" : "light"} />
            {item.locationLabel}
            {hasOnlyAreaGeography ? <small>Approximate</small> : null}
          </span>
        </span>
      </Button>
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
}

function Inspector({
  item,
  query,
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
  query: string;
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
  const openings = filterPublicMapItemOpenings(item, query);
  const hasOpeningFilter = Boolean(
    item.openings?.length && openings.length !== item.openings.length,
  );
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
      exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 12 }}
      transition={
        reduce
          ? { duration: 0 }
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
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onPrevious}
                aria-label="Show previous result at this location"
                title="Previous result"
              >
                <CaretLeft aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onNext}
                aria-label="Show next result at this location"
                title="Next result"
              >
                <CaretRight aria-hidden />
              </Button>
            </>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close details"
            title="Close details"
          >
            <X aria-hidden />
          </Button>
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
      ) : null}

      <div className={styles["inspectorBody"]}>
        <m.h2
          layoutId={reduce ? undefined : `map-result-title-${item.id}`}
          transition={{
            type: "spring",
            stiffness: 360,
            damping: 38,
            mass: 0.8,
          }}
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

        {item.kind === "event" && item.space ? (
          <Link
            href={item.space.href}
            className={styles["locationDisclosure"]}
            aria-label={item.space.name}
          >
            <Buildings aria-hidden weight="regular" />
            <span>
              <strong>{item.space.name}</strong>
              <small>
                {item.space.statusLabel}. This Event remains independently
                hosted.
              </small>
            </span>
            <ArrowRight aria-hidden />
          </Link>
        ) : null}

        {item.kind === "job" && item.openings ? (
          <section
            className={styles["openingPreview"]}
            aria-label={
              hasOpeningFilter ? "Matching openings" : "Current openings"
            }
          >
            <div className={styles["openingPreviewHeading"]}>
              <strong>
                {hasOpeningFilter ? "Matching openings" : "Current openings"}
              </strong>
              <span>{openings.length.toLocaleString("en-US")}</span>
            </div>
            <ul>
              {openings.map((opening) => (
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
            {item.detailPath &&
            (item.openings.length > 4 || hasOpeningFilter) ? (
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
              href={item.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className={styles["sourceAction"]}
            >
              <span>
                {item.kind === "job" ? "Apply at source" : "Continue to host"}
              </span>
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
  field,
  jobsEvidence,
  nowIso = new Date().toISOString(),
  liveClock = false,
}: {
  field: PublicMapFieldProjection;
  jobsEvidence?: {
    status: "current" | "partial" | "expired" | "empty";
    checkedAt: string | null;
  };
  nowIso?: string;
  liveClock?: boolean;
}) {
  const items = field.data.items;
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [hydrated, setHydrated] = useState(false);
  const cohortsRequested = searchParams.has("cohorts");
  const [cohortsOpen, setCohortsVisible] = useState(cohortsRequested);
  useEffect(() => {
    setCohortsVisible(cohortsRequested);
  }, [cohortsRequested]);
  const initialView = useMemo(() => {
    const view = readPublicMapView(
      pathname,
      new URLSearchParams(searchParams.toString()),
    );
    // Places no longer has a public lens; old links open current discovery.
    return view.layers.length === 1 && view.layers[0] === "place"
      ? { ...view, layers: LAYERS.map(({ id }) => id) }
      : view;
  }, [pathname, searchParams]);
  const [layers, setLayers] = useState<PublicMapLayer[]>(initialView.layers);
  const [query, setQuery] = useState(initialView.query);
  const [composerFocused, setComposerFocused] = useState(false);
  const deferredQuery = useDeferredValue(query);
  const savedRequested = searchParams.has("saved") && !cohortsRequested;
  const [savedOnly, setSavedOnly] = useState(savedRequested);
  useEffect(() => {
    setSavedOnly(savedRequested);
  }, [savedRequested]);

  function setMapPanel(panel: "cohorts" | "saved" | null) {
    const url = new URL(window.location.href);
    url.searchParams.delete("cohorts");
    url.searchParams.delete("saved");
    if (panel) {
      url.searchParams.set(panel, "1");
    }
    setCohortsVisible(panel === "cohorts");
    setSavedOnly(panel === "saved");
    setDetailsOpen(false);
    const destination = `${url.pathname}${url.search}${url.hash}`;
    if (
      destination !==
      `${window.location.pathname}${window.location.search}${window.location.hash}`
    ) {
      window.history.pushState(null, "", destination);
    }
  }

  function setCohortsOpen(open: boolean) {
    setMapPanel(open ? "cohorts" : null);
  }
  const [displayMode, setDisplayMode] = useState<"split" | "list" | "map">(
    "split",
  );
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
  const {
    saved,
    toggle: toggleSaved,
    account: accountSaves,
    guestImport,
  } = useSavedMapItems();
  const introduction = useMapIntroduction(
    pathname === "/" && searchParams.size === 0,
  );
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [guestImportMessage, setGuestImportMessage] = useState<string | null>(
    null,
  );
  const saveExplainedRef = useRef(false);
  async function saveItem(id: string) {
    if (accountSaves && saved.has(id)) {
      window.location.assign(`/app/next?item=${encodeURIComponent(id)}`);
      return;
    }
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
    const matches = filterPublicMapFieldItems(
      items.filter(
        (item) => item.kind !== "venue" || item.objectType === "organization",
      ),
      {
        query: deferredQuery,
        layers,
      },
    );
    return savedOnly ? matches.filter((item) => saved.has(item.id)) : matches;
  }, [deferredQuery, items, layers, saved, savedOnly]);
  const eventOnly = layers.length === 1 && layers[0] === "event";
  const jobEvidenceExpired =
    layers.length === 1 &&
    layers[0] === "job" &&
    jobsEvidence?.status === "expired";
  const jobCheckedAt = jobsEvidence?.checkedAt
    ? new Date(jobsEvidence.checkedAt)
    : null;
  const lastJobCheck =
    jobCheckedAt && !Number.isNaN(jobCheckedAt.getTime())
      ? new Intl.DateTimeFormat("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
          timeZone: "UTC",
        }).format(jobCheckedAt)
      : null;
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
    };
  }, [eventOnly, now, resultItems, viewportBounds]);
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
    layers.length === 1 && layers[0] === "job"
      ? `${countLabel(openingCount, "opening")} · ${countLabel(resultItems.length, "organization")}`
      : layers.length === 1 && layers[0] === "event"
        ? countLabel(eventCount, "event")
        : layers.length === 1 && layers[0] === "place"
          ? `${placeCount.toLocaleString("en-US")} verified ${placeCount === 1 ? "place" : "places"}`
          : [
              openingCount ? countLabel(openingCount, "job") : null,
              eventCount ? countLabel(eventCount, "event") : null,
              "2 cohorts",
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
    introduction.dismiss();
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
    introduction.dismiss();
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
    introduction.dismiss();
    const next = [layer];
    setLayers(next);
    syncUrl({ layers: next });
  }

  function showAllLayers() {
    introduction.dismiss();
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
      accountSaves={accountSaves}
      hovered={hoveredId === item.id}
      onSelect={() => selectItem(item.id)}
      onSave={() => {
        void saveItem(item.id);
      }}
      onHover={(hovered) => setHoveredId(hovered ? item.id : null)}
    />
  );

  return (
    <Field
      as="div"
      className={`${styles["shell"]} bp-system`}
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
          <div
            className={styles["searchEntry"]}
            data-hint={(!query && !composerFocused) || undefined}
          >
            <Input
              ref={composerRef}
              type="search"
              value={query}
              onChange={(event) => updateQuery(event.target.value)}
              onFocus={() => setComposerFocused(true)}
              onBlur={() => setComposerFocused(false)}
              placeholder="Search Buffalo"
              aria-label="Search the Buffalo map"
              autoComplete="off"
            />
            <RotatingSearchHint active={!query && !composerFocused} />
          </div>
          {query ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => updateQuery("")}
              aria-label="Clear map search"
              title="Clear search"
            >
              <X aria-hidden />
            </Button>
          ) : (
            <kbd aria-hidden>⌘ K</kbd>
          )}
        </form>

        <MapNavigation
          savedAction={
            <div className={styles["frameActions"]}>
              <Button
                type="button"
                variant="ghost"
                size="content"
                className={styles["frameSaved"]}
                data-feedback={Boolean(saveNotice) || undefined}
                aria-pressed={savedOnly}
                aria-label={`Saved, ${saved.size.toLocaleString("en-US")} items`}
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
                  {accountSaves && (
                    <Link href="/app/next">View saved items →</Link>
                  )}
                </div>
              ) : null}
            </div>
          }
          onCohorts={() => {
            introduction.dismiss();
            setDisplayMode("split");
            setCohortsOpen(true);
          }}
          onIntroduction={() => {
            setDetailsOpen(false);
            introduction.replay();
          }}
        />
      </header>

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
            data-saved-only={savedOnly ? "true" : undefined}
            tabIndex={-1}
          >
            <>
              <header className={styles["discoveryHeading"]}>
                <div className={styles["discoveryEyebrow"]}>
                  <MapPin aria-hidden /> Buffalo & Western New York
                </div>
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
                <p>
                  {savedOnly
                    ? "Return to something that caught your eye."
                    : activeLens === "job"
                      ? "See who’s hiring. Find a role worth applying for."
                      : activeLens === "event"
                        ? "Find your next reason to get out and meet people."
                        : activeLens === "place"
                          ? "Find somewhere to make, learn, and work."
                          : "Find local jobs, events, and cohorts."}
                </p>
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
                <div className={styles["eventTimeRow"]}>
                  <SegmentedControl
                    label="Event time"
                    options={EVENT_TIME_OPTIONS}
                    value={eventTimeScope}
                    onValueChange={setEventTimeScope}
                  />
                </div>
              ) : null}
              <div className={styles["resultToolbar"]}>
                <span>{resultCountLabel || "No results"}</span>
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
                      : jobEvidenceExpired
                        ? "Job source checks are out of date."
                        : eventOnly
                          ? eventScopeEmptyCopy(eventTimeScope).title
                          : emptyCopy(layers)}
                  </strong>
                  <p>
                    {savedOnly
                      ? "Turn off Saved to return to every published result."
                      : jobEvidenceExpired
                        ? `We’ve paused these listings until the sources are checked again.${lastJobCheck ? ` Last checked ${lastJobCheck}.` : ""}`
                        : eventOnly
                          ? eventScopeEmptyCopy(eventTimeScope).detail
                          : query
                            ? "Try a shorter phrase or clear the search."
                            : "Turn on another layer."}
                  </p>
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
          <PublicMapCanvas
            items={
              introduction.open
                ? items.filter(
                    (item) =>
                      item.kind !== "venue" ||
                      item.objectType === "organization",
                  )
                : visibleItems
            }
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
            selectedId={introduction.open ? null : selectedId}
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
        <div className={styles["mapAtmosphere"]} aria-hidden />
        {!introduction.open ? (
          <div className={styles["mapContext"]}>
            <MapPin aria-hidden />
            <span>Buffalo & WNY</span>
            <span>Explore the map</span>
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
            query={deferredQuery}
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
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={closeInspector}
              aria-label="Close details"
              title="Close details"
            >
              <X aria-hidden />
            </Button>
          </div>
          {inspectorState !== "error" ? (
            <div className={styles["inspectorLoadingMedia"]} aria-hidden>
              <span />
            </div>
          ) : null}
          <div className={styles["inspectorBody"]}>
            <h2>{selected.title}</h2>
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
                  className={styles["inspectorLoadingMeta"]}
                  aria-hidden="true"
                />
                <span
                  className={styles["inspectorLoadingLine"]}
                  aria-hidden="true"
                />
                <span
                  className={styles["inspectorLoadingLine"]}
                  aria-hidden="true"
                />
                <span
                  className={styles["inspectorLoadingDisclosure"]}
                  aria-hidden
                >
                  <i />
                  <i />
                </span>
                <span className={styles["inspectorLoadingList"]} aria-hidden>
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                <span
                  className={styles["inspectorLoadingAction"]}
                  aria-hidden
                />
              </div>
            )}
          </div>
        </SystemInspector>
      ) : null}
    </Field>
  );
}
