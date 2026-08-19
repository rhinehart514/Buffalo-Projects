"use client";

import {
  ArrowRight,
  ArrowSquareOut,
  BookmarkSimple,
  Briefcase,
  CalendarDots,
  CheckCircle,
  CirclesThreePlus,
  MapPin,
  MapTrifold,
  Question,
  UsersThree,
  X,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useMemo, useState } from "react";

import styles from "./LocalFieldPrototype.module.css";

type FieldFilter = "field" | "job" | "event";

export interface LocalFieldItem {
  id: string;
  kind: "job" | "event";
  title: string;
  organization: string;
  location: string;
  known: [string, string];
  unknown: string;
  sourceName: string;
  sourceUrl: string;
  marker: { x: number; y: number };
}

const FILTERS = [
  { id: "field", label: "Field", icon: MapTrifold },
  { id: "job", label: "Jobs", icon: Briefcase },
  { id: "event", label: "Events", icon: CalendarDots },
] as const;

function OpenPathMark() {
  return (
    <svg
      aria-hidden="true"
      className={styles["mark"]}
      viewBox="0 0 40 40"
      fill="none"
    >
      <path d="M7 32V8h12v24" />
      <path d="M19 8h5a9 9 0 0 1 0 18h-5" />
      <path d="m13 32 6-7 6 7" />
    </svg>
  );
}

function FieldMap({ active }: { active: LocalFieldItem }) {
  const { x, y } = active.marker;

  return (
    <div
      className={styles["mapCanvas"]}
      aria-label="Buffalo area context field"
    >
      <svg
        aria-hidden="true"
        className={styles["topography"]}
        viewBox="0 0 900 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <path
          className={styles["water"]}
          d="M0 0h250l62 90-24 107 42 84-76 83 21 112-82 80 35 150-83 194H0Z"
        />
        <g className={styles["contours"]}>
          <path d="M240 35c159 63 127 152 281 205s203-50 342 19" />
          <path d="M230 76c135 72 98 159 262 213s229-54 382 31" />
          <path d="M252 128c115 52 111 155 247 201s218-37 362 48" />
          <path d="M300 182c92 31 115 122 239 154s190-9 301 70" />
          <path d="M286 530c111-88 221-66 312 13s167 97 280 49" />
          <path d="M258 584c123-81 235-53 325 30s175 101 295 43" />
          <path d="M234 641c139-78 247-44 342 42s179 91 302 36" />
          <path d="M355 270c-59 101-42 210 52 281s114 169 71 297" />
          <path d="M435 235c-49 110-20 214 72 280s130 166 86 326" />
          <path d="M526 218c-41 104-10 198 70 269s140 166 112 329" />
        </g>
        <g className={styles["streetTrace"]}>
          <path d="M306 705 760 256" />
          <path d="m290 522 466 31" />
          <path d="m382 312 285 435" />
          <path d="m352 418 416 83" />
        </g>
      </svg>

      <div className={styles["placeLabel"]} data-position="north">
        North Buffalo
      </div>
      <div className={styles["placeLabel"]} data-position="downtown">
        Buffalo
      </div>
      <div className={styles["placeLabel"]} data-position="lake">
        Lake Erie
      </div>

      <svg
        aria-hidden="true"
        className={styles["connection"]}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <path
          d={`M 0 42 C 18 42, ${Math.max(x - 18, 22)} ${y}, ${x} ${y}`}
          pathLength={1}
        />
      </svg>

      {[
        { x: 39, y: 29 },
        { x: 76, y: 37 },
        { x: 76, y: 68 },
        { x: 48, y: 73 },
      ].map((marker, index) => (
        <span
          aria-hidden="true"
          className={styles["passiveMarker"]}
          key={`${marker.x}-${marker.y}`}
          style={{ left: `${marker.x}%`, top: `${marker.y}%` }}
        >
          {index + 1}
        </span>
      ))}

      <span
        aria-label={`Selected on the area field: ${active.title}`}
        className={styles["activeMarker"]}
        style={{ left: `${x}%`, top: `${y}%` }}
      >
        <span />
      </span>

      <p className={styles["mapNote"]}>Area context · not directions</p>
    </div>
  );
}

function ItemInspector({
  item,
  saved,
  onSave,
  onClose,
  mobile = false,
}: {
  item: LocalFieldItem;
  saved: boolean;
  onSave: () => void;
  onClose?: () => void;
  mobile?: boolean;
}) {
  return (
    <aside
      aria-label={`${item.title} details`}
      className={mobile ? styles["mobileInspector"] : styles["inspectorOuter"]}
      key={item.id}
    >
      <div className={styles["inspectorInner"]}>
        <div className={styles["inspectorHeader"]}>
          <p>{item.kind === "job" ? "Job" : "External event"}</p>
          {onClose ? (
            <button
              aria-label="Close details"
              className={styles["closeButton"]}
              onClick={onClose}
              type="button"
            >
              <X aria-hidden weight="light" />
            </button>
          ) : null}
        </div>

        <div className={styles["inspectorTitle"]}>
          <h2>{item.title}</h2>
          <p>{item.organization}</p>
        </div>

        <div className={styles["factGroup"]}>
          <h3>Known</h3>
          {item.known.map((fact, index) => (
            <div className={styles["fact"]} key={fact}>
              {index === 0 ? (
                <MapPin aria-hidden weight="light" />
              ) : (
                <CheckCircle aria-hidden weight="light" />
              )}
              <span>{fact}</span>
            </div>
          ))}
        </div>

        <div className={styles["factGroup"]}>
          <h3>Unknown</h3>
          <div className={styles["fact"]}>
            <Question aria-hidden weight="light" />
            <span>{item.unknown}</span>
          </div>
        </div>

        <div className={styles["factGroup"]}>
          <h3>Source</h3>
          <div className={styles["fact"]}>
            <ArrowSquareOut aria-hidden weight="light" />
            <span>{item.sourceName}</span>
          </div>
        </div>

        <div className={styles["inspectorActions"]}>
          <a
            className={styles["primaryAction"]}
            href={item.sourceUrl}
            rel="noreferrer"
            target="_blank"
          >
            <span>Continue to source</span>
            <span className={styles["actionIcon"]}>
              <ArrowSquareOut aria-hidden weight="light" />
            </span>
          </a>
          <button
            className={styles["secondaryAction"]}
            onClick={onSave}
            type="button"
          >
            <span>{saved ? "Saved" : "Save for later"}</span>
            <span className={styles["actionIcon"]}>
              <BookmarkSimple aria-hidden weight={saved ? "fill" : "light"} />
            </span>
          </button>
        </div>
      </div>
    </aside>
  );
}

export function LocalFieldPrototype({ items }: { items: LocalFieldItem[] }) {
  const [filter, setFilter] = useState<FieldFilter>("field");
  const [activeId, setActiveId] = useState(items[0]?.id ?? "");
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set());
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  const visibleItems = useMemo(
    () =>
      filter === "field" ? items : items.filter((item) => item.kind === filter),
    [filter, items],
  );
  const active =
    visibleItems.find((item) => item.id === activeId) ??
    visibleItems[0] ??
    items[0];

  if (!active) {
    return null;
  }

  const selectFilter = (next: FieldFilter) => {
    const nextItems =
      next === "field" ? items : items.filter((item) => item.kind === next);
    setFilter(next);
    if (nextItems[0]) {
      setActiveId(nextItems[0].id);
    }
  };

  const selectItem = (item: LocalFieldItem) => {
    setActiveId(item.id);
    setMobileInspectorOpen(true);
  };

  const closeMobileInspector = () => {
    setMobileInspectorOpen(false);
    window.setTimeout(
      () => document.getElementById(`field-item-${active.id}`)?.focus(),
      0,
    );
  };

  const toggleSaved = () => {
    setSavedIds((current) => {
      const next = new Set(current);
      if (next.has(active.id)) {
        next.delete(active.id);
      } else {
        next.add(active.id);
      }
      return next;
    });
  };

  return (
    <main className={`bp-system ${styles["shell"]}`}>
      <div className={styles["prototypeNote"]}>
        <span>Design prototype</span>
        <Link href="/design">Back to design workbench</Link>
      </div>

      <div className={styles["workspace"]}>
        <nav aria-label="Local field views" className={styles["navRail"]}>
          <Link
            aria-label="Buffalo Projects home"
            className={styles["brandLink"]}
            href="/"
          >
            <span>Buffalo</span>
            <span>Projects</span>
            <OpenPathMark />
          </Link>

          <div className={styles["navItems"]}>
            {FILTERS.map(({ id, label, icon: Icon }) => (
              <button
                aria-current={filter === id ? "page" : undefined}
                className={styles["navButton"]}
                data-active={filter === id}
                key={id}
                onClick={() => selectFilter(id)}
                type="button"
              >
                <Icon aria-hidden weight="light" />
                <span>{label}</span>
              </button>
            ))}
            <Link className={styles["navButton"]} href="/open-cohort">
              <UsersThree aria-hidden weight="light" />
              <span>Cohort</span>
            </Link>
          </div>
        </nav>

        <section aria-labelledby="field-title" className={styles["listRail"]}>
          <div className={styles["orientation"]}>
            <h1 id="field-title">What’s happening around you.</h1>
            <p>Source-checked local context. Your next step stays yours.</p>
          </div>

          <div className={styles["listHeading"]}>
            <h2>
              {filter === "field"
                ? "Nearby now"
                : filter === "job"
                  ? "Current jobs"
                  : "Upcoming events"}
            </h2>
            <span>{visibleItems.length}</span>
          </div>

          <div className={styles["itemList"]}>
            {visibleItems.map((item) => {
              const selected = item.id === active.id;
              return (
                <button
                  aria-pressed={selected}
                  className={styles["itemButton"]}
                  data-selected={selected}
                  id={`field-item-${item.id}`}
                  key={item.id}
                  onClick={() => selectItem(item)}
                  type="button"
                >
                  <span className={styles["itemSignal"]} />
                  <span className={styles["itemCopy"]}>
                    <strong>{item.title}</strong>
                    <span>{item.organization}</span>
                    <small>{item.location}</small>
                  </span>
                  <span className={styles["itemDot"]} />
                </button>
              );
            })}
          </div>
        </section>

        <section
          aria-label="Buffalo area field"
          className={styles["fieldFrame"]}
        >
          <FieldMap active={active} />
          <div className={styles["continuityRail"]}>
            <CirclesThreePlus aria-hidden weight="light" />
            <div>
              <strong>Open Cohort</strong>
              <span>Planning now</span>
            </div>
            <Link href="/open-cohort">
              <span>Register interest</span>
              <span className={styles["actionIcon"]}>
                <ArrowRight aria-hidden weight="light" />
              </span>
            </Link>
          </div>
        </section>

        <div className={styles["desktopInspector"]}>
          <ItemInspector
            item={active}
            onSave={toggleSaved}
            saved={savedIds.has(active.id)}
          />
        </div>

        {mobileInspectorOpen ? (
          <ItemInspector
            item={active}
            mobile
            onClose={closeMobileInspector}
            onSave={toggleSaved}
            saved={savedIds.has(active.id)}
          />
        ) : null}
      </div>
    </main>
  );
}
