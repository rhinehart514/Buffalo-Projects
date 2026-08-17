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
  ShieldCheck,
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
import type { ReactNode } from "react";
import type { RefObject } from "react";

import { filterPublicMapItems, readPublicMapView } from "./publicMap";
import styles from "./PublicMapShell.module.css";
import type { PublicMapBounds, PublicMapItem, PublicMapLayer } from "./types";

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
  { id: "job", label: "Jobs", icon: Briefcase },
  { id: "event", label: "Events", icon: CalendarDots },
  { id: "venue", label: "Places", icon: Buildings },
  { id: "cohort", label: "Open Cohort", icon: Sparkle },
];

const SAVED_KEY = "buffalo-projects:public-map:saved:v1";
const PAGE_SIZE = 80;
const COLLAPSED_RESULT_COUNT = 3;

function mapSectionKey(item: PublicMapItem): string {
  if (!item.geometry) {
    return item.id;
  }
  const [longitude, latitude] = item.geometry.coordinates;
  return item.geometry.precision === "area"
    ? `area:${longitude.toFixed(5)}:${latitude.toFixed(5)}:${item.geometry.label}`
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
    return "Permanent place";
  }
  return "Open Cohort";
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

function resultsHeading(
  layers: readonly PublicMapLayer[],
  expanded: boolean,
): string {
  if (expanded) {
    return "All around Buffalo";
  }
  if (layers.length === 1 && layers[0] === "job") {
    return "Buffalo is hiring";
  }
  if (layers.length === 1 && layers[0] === "event") {
    return "What’s happening";
  }
  if (layers.length === 1 && layers[0] === "venue") {
    return "Places that help";
  }
  if (layers.length === 1 && layers[0] === "cohort") {
    return "Make something here";
  }
  return "Buffalo right now";
}

function isInsideBounds(
  item: PublicMapItem,
  bounds: PublicMapBounds | null,
): boolean {
  if (!item.geometry || !bounds) {
    return true;
  }
  const [longitude, latitude] = item.geometry.coordinates;
  return (
    longitude >= bounds.west &&
    longitude <= bounds.east &&
    latitude >= bounds.south &&
    latitude <= bounds.north
  );
}

function prioritizeNearbyItems(
  items: readonly PublicMapItem[],
): PublicMapItem[] {
  const rank = (item: PublicMapItem): number => {
    if (item.kind === "venue") {
      return 0;
    }
    if (item.kind === "job" && item.geometry?.precision === "address") {
      return 1;
    }
    if (item.kind === "event" && item.geometry?.precision === "address") {
      return 2;
    }
    if (item.kind === "job") {
      return 3;
    }
    if (item.kind === "event") {
      return 4;
    }
    if (item.kind === "cohort") {
      return 5;
    }
    return 6;
  };
  return items
    .map((item, index) => ({ item, index, rank: rank(item) }))
    .sort((left, right) => left.rank - right.rank || left.index - right.index)
    .map(({ item }) => item);
}

function useSavedItems() {
  const [saved, setSaved] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    try {
      const value = window.localStorage.getItem(SAVED_KEY);
      if (!value) {
        return;
      }
      const parsed = JSON.parse(value) as { version?: unknown; ids?: unknown };
      if (parsed.version === 1 && Array.isArray(parsed.ids)) {
        setSaved(
          new Set(
            parsed.ids.filter((id): id is string => typeof id === "string"),
          ),
        );
      }
    } catch {
      window.localStorage.removeItem(SAVED_KEY);
    }
  }, []);

  const toggle = useCallback((id: string) => {
    setSaved((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      window.localStorage.setItem(
        SAVED_KEY,
        JSON.stringify({ version: 1, ids: [...next] }),
      );
      return next;
    });
  }, []);

  return { saved, toggle };
}

function ResultRow({
  item,
  active,
  saved,
  hovered,
  onSelect,
  onSave,
  onHover,
}: {
  item: PublicMapItem;
  active: boolean;
  saved: boolean;
  hovered: boolean;
  onSelect: () => void;
  onSave: () => void;
  onHover: (hovered: boolean) => void;
}) {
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
          <span>{item.organization}</span>
          <span className={styles["resultLocation"]}>
            <MapPin
              aria-hidden
              weight={item.geometry?.precision === "address" ? "fill" : "light"}
            />
            {item.locationLabel}
            {item.geometry?.precision === "area" ? (
              <small>Approximate</small>
            ) : null}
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
  onOpenCohort,
  cohortInterest,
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
  onOpenCohort: () => void;
  cohortInterest: ReactNode;
  inspectorRef: RefObject<HTMLElement | null>;
}) {
  const precision = item.geometry
    ? item.geometry.precision === "address"
      ? "Verified address"
      : "Approximate area"
    : "No map position published";
  const primaryFact =
    (item.kind === "job" ? item.facts[1] : item.facts[0]) ?? item.locationLabel;
  const locationName = item.geometry?.label ?? item.locationLabel;
  const locationDetails = (
    <>
      <MapPin
        aria-hidden
        weight={item.geometry?.precision === "address" ? "regular" : "light"}
      />
      <span>
        <strong>{locationName}</strong>
        <small>
          {precision} <span aria-hidden>·</span> {item.sourceName}
        </small>
      </span>
      {item.detailPath && item.kind !== "cohort" && !item.openings ? (
        <ArrowRight aria-hidden />
      ) : null}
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
              <span className={styles["groupProgress"]} aria-hidden="true">
                {Array.from({ length: groupCount }, (_, index) => (
                  <i key={index} data-active={index === groupPosition} />
                ))}
              </span>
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

        {item.detailPath && item.kind !== "cohort" && !item.openings ? (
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

        {item.kind === "cohort" ? (
          <div className={styles["cohortForm"]}>{cohortInterest}</div>
        ) : (
          <div className={styles["inspectorActions"]}>
            {item.kind === "venue" ? (
              <button
                type="button"
                className={styles["primaryAction"]}
                onClick={onOpenCohort}
              >
                <span>See what&apos;s happening</span>
                <ArrowRight aria-hidden />
              </button>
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
        )}

        <button type="button" className={styles["saveAction"]} onClick={onSave}>
          {saved ? <Check aria-hidden /> : <BookmarkSimple aria-hidden />}
          {saved ? "Saved for later" : "Save for later"}
        </button>

        {item.kind === "venue" ? (
          <button
            type="button"
            className={styles["cohortPreview"]}
            onClick={onOpenCohort}
          >
            <span className={styles["cohortPreviewTopline"]}>
              <span>Open Cohort at this location</span>
              <span>Planning now</span>
            </span>
            <strong>Open Cohort</strong>
            <span>Beginners and unfinished work are welcome.</span>
            <span>No dates announced yet</span>
          </button>
        ) : null}
      </div>
    </SystemInspector>
  );
}

export function PublicMapShell({
  items,
  cohortInterest,
}: {
  items: readonly PublicMapItem[];
  cohortInterest: ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const initialView = useMemo(
    () =>
      readPublicMapView(pathname, new URLSearchParams(searchParams.toString())),
    [pathname, searchParams],
  );
  const [query, setQuery] = useState(initialView.query);
  const deferredQuery = useDeferredValue(query);
  const [layers, setLayers] = useState<PublicMapLayer[]>(initialView.layers);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialView.selectedId,
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [resultsExpanded, setResultsExpanded] = useState(false);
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
  const { saved, toggle: toggleSaved } = useSavedItems();
  const handleMapReady = useCallback(() => setMapState("ready"), []);
  const handleMapUnavailable = useCallback(
    () => setMapState("unavailable"),
    [],
  );

  useEffect(() => {
    document.documentElement.classList.add("bp-public-map-active");
    return () =>
      document.documentElement.classList.remove("bp-public-map-active");
  }, []);

  useEffect(() => {
    setRandomOrder(new Map(shuffledIds(items).map((id, index) => [id, index])));
  }, [items]);

  useEffect(() => {
    setSelectedId(initialView.selectedId);
  }, [initialView.selectedId]);

  const visibleItems = useMemo(
    () => filterPublicMapItems(items, { query: deferredQuery, layers }),
    [deferredQuery, items, layers],
  );
  const selected = visibleItems.find((item) => item.id === selectedId) ?? null;
  const selectedGroup = selected
    ? visibleItems
        .filter((item) => mapSectionKey(item) === mapSectionKey(selected))
        .sort(
          (left, right) =>
            (randomOrder.get(left.id) ?? 0) - (randomOrder.get(right.id) ?? 0),
        )
    : [];
  const selectedGroupPosition = selected
    ? selectedGroup.findIndex((item) => item.id === selected.id)
    : -1;
  const resultItems = visibleItems.filter(
    (item) => item.kind !== "cohort" || !layers.includes("venue"),
  );
  const nearbyItems = prioritizeNearbyItems(
    resultItems.filter((item) => isInsideBounds(item, viewportBounds)),
  );
  const visibleResults = resultsExpanded
    ? resultItems.slice(0, visibleLimit)
    : nearbyItems.slice(0, COLLAPSED_RESULT_COUNT);
  const openingCount = resultItems.reduce(
    (total, item) => total + (item.openings?.length ?? 0),
    0,
  );
  const eventCount = resultItems.filter((item) => item.kind === "event").length;
  const placeCount = resultItems.filter((item) => item.kind === "venue").length;
  const resultCountLabel =
    layers.length === 1 && layers[0] === "job"
      ? `${openingCount.toLocaleString("en-US")} openings · ${resultItems.length.toLocaleString("en-US")} organizations`
      : [
          openingCount ? `${openingCount.toLocaleString("en-US")} jobs` : null,
          eventCount ? `${eventCount.toLocaleString("en-US")} events` : null,
          placeCount ? `${placeCount.toLocaleString("en-US")} place` : null,
        ]
          .filter((value): value is string => Boolean(value))
          .join(" · ");

  const syncUrl = useCallback(
    (next: {
      query?: string;
      layers?: PublicMapLayer[];
      selectedId?: string | null;
    }) => {
      const params = new URLSearchParams(window.location.search);
      const nextQuery = next.query ?? query;
      const nextLayers = next.layers ?? layers;
      const nextSelected =
        next.selectedId === undefined ? selectedId : next.selectedId;
      if (nextQuery.trim()) {
        params.set("q", nextQuery.trim());
      } else {
        params.delete("q");
      }
      const defaults = readPublicMapView(
        pathname,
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
        `${pathname}${params.size ? `?${params}` : ""}`,
      );
    },
    [layers, pathname, query, selectedId],
  );

  useEffect(() => {
    const timeout = window.setTimeout(() => syncUrl({ query }), 220);
    return () => window.clearTimeout(timeout);
  }, [query, syncUrl]);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
    if (selectedId && !visibleItems.some((item) => item.id === selectedId)) {
      setSelectedId(null);
      syncUrl({ selectedId: null });
    }
  }, [deferredQuery, layers, selectedId, syncUrl, visibleItems]);

  function selectItem(id: string) {
    if (!selectedId && document.activeElement instanceof HTMLElement) {
      selectionOriginRef.current = document.activeElement;
    }
    setSelectedId(id);
    syncUrl({ selectedId: id });
    window.setTimeout(
      () => inspectorRef.current?.focus({ preventScroll: true }),
      0,
    );
  }

  function closeInspector() {
    const previousId = selectedId;
    const origin = selectionOriginRef.current;
    selectionOriginRef.current = null;
    setSelectedId(null);
    syncUrl({ selectedId: null });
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
  }

  function moveWithinSelectedGroup(direction: -1 | 1) {
    if (selectedGroup.length < 2 || selectedGroupPosition < 0) {
      return;
    }
    const nextPosition =
      (selectedGroupPosition + direction + selectedGroup.length) %
      selectedGroup.length;
    const nextItem = selectedGroup[nextPosition];
    if (nextItem) {
      selectItem(nextItem.id);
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
  }

  return (
    <Field className={`${styles["shell"]} bp-system`} data-bp-map-shell>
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
        <div className={styles["cityIdentity"]}>
          <span>
            <i aria-hidden /> Buffalo / Western New York
          </span>
          <strong>Useful local things, in place.</strong>
        </div>
        <div className={styles["topActions"]}>
          <Link href="/methodology/jobs-and-events">
            <Info aria-hidden />
            How sources work
          </Link>
          <span>
            <ShieldCheck aria-hidden />
            No account required
          </span>
        </div>
      </header>

      <Rail as="aside" className={styles["navRail"]} aria-label="Map layers">
        <div className={styles["navRailTop"]}>
          {LAYERS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={layers.includes(id)}
              aria-label={`${layers.includes(id) ? "Hide" : "Show"} ${label}`}
              title={label}
              onClick={() => toggleLayer(id)}
            >
              <Icon
                aria-hidden
                weight={layers.includes(id) ? "fill" : "regular"}
              />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <div className={styles["navRailBottom"]}>
          <Link
            href="/methodology/jobs-and-events"
            title="Source methodology"
            aria-label="Source methodology"
          >
            <Info aria-hidden />
          </Link>
        </div>
      </Rail>

      <section
        className={styles["resultsRail"]}
        id="map-results"
        aria-label="Local results"
      >
        <div className={styles["resultsHeading"]}>
          <div>
            <h1>{resultsHeading(layers, resultsExpanded)}</h1>
            <span aria-live="polite">{resultCountLabel}</span>
          </div>
        </div>
        <div className={styles["mobileLayerRow"]} aria-label="Map layers">
          {LAYERS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={layers.includes(id)}
              onClick={() => toggleLayer(id)}
            >
              {label}
            </button>
          ))}
        </div>
        {visibleResults.length ? (
          <ol className={styles["resultsList"]}>
            {visibleResults.map((item) => (
              <ResultRow
                key={item.id}
                item={item}
                active={item.id === selectedId}
                saved={saved.has(item.id)}
                hovered={hoveredId === item.id}
                onSelect={() => selectItem(item.id)}
                onSave={() => toggleSaved(item.id)}
                onHover={(hovered) => setHoveredId(hovered ? item.id : null)}
              />
            ))}
          </ol>
        ) : (
          <div className={styles["emptyState"]}>
            <Compass aria-hidden weight="light" />
            <strong>{emptyCopy(layers)}</strong>
            <p>Try a broader phrase or turn on another layer.</p>
          </div>
        )}
        {resultsExpanded && visibleLimit < resultItems.length ? (
          <button
            className={styles["moreButton"]}
            type="button"
            onClick={() => setVisibleLimit((value) => value + PAGE_SIZE)}
          >
            Show more results
          </button>
        ) : null}
        {resultItems.length > COLLAPSED_RESULT_COUNT ? (
          <button
            className={styles["allResultsButton"]}
            type="button"
            onClick={() => setResultsExpanded((value) => !value)}
          >
            {resultsExpanded ? "Show nearby" : "View all results"}
          </button>
        ) : null}
      </section>

      <Frame
        className={styles["mapStage"]}
        data-bp-map-stage
        aria-label="Buffalo area map"
      >
        <div className={styles["mapCanvas"]} data-bp-map-canvas>
          <PublicMapCanvas
            items={visibleItems}
            selectedId={selectedId}
            hoveredId={hoveredId}
            onSelect={selectItem}
            onHover={setHoveredId}
            onReady={handleMapReady}
            onUnavailable={handleMapUnavailable}
            onViewportChange={setViewportBounds}
          />
        </div>
        <div className={styles["mapAtmosphere"]} aria-hidden />
        {mapState === "loading" ? (
          <div className={styles["mapStatus"]}>
            <span /> Loading the public map
          </div>
        ) : null}
        {mapState === "unavailable" ? (
          <div className={styles["mapUnavailable"]}>
            <MapTrifold aria-hidden weight="light" />
            <strong>The map could not load.</strong>
            <span>Every result is still available in the list.</span>
          </div>
        ) : null}
        <div className={styles["searchSurface"]}>
          <label className={styles["search"]}>
            <MagnifyingGlass aria-hidden />
            <span className="sr-only">Search the Buffalo map</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find work, events, places in Buffalo"
              aria-label="Search the Buffalo map"
              type="search"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                title="Clear search"
              >
                <X aria-hidden />
              </button>
            ) : null}
          </label>
        </div>
        <p className={styles["mapSourceNote"]}>
          Sources remain the final authority.
        </p>
      </Frame>

      {selected ? (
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
          onOpenCohort={() => selectItem("cohort:open-cohort")}
          cohortInterest={cohortInterest}
          inspectorRef={inspectorRef}
        />
      ) : null}
    </Field>
  );
}
