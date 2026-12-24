"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";

import {
  rolesSentence,
  type OpenRole,
  type OpenRolesRead,
} from "../openRolesRead";
import {
  ageWords,
  marksInBand,
  roleField,
  type FieldMark,
  type RoleField,
} from "../roleField";

import styles from "./OpenRoles.module.css";
import { RoleSheet } from "./RoleSheet";

import { Button } from "@/components/ui/Button";
import { shortPay } from "@/jobs/shortPay";
import { shortDay } from "@/organizationRecord/employerAnswer";
import { formatBuffaloDate } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

/** One cell of the field, in the drawing's own units. */
const STEP = 14;
const SQUARE = 11;
const ROWS_SHOWN = 30;
/** Squares never grow past this on screen, however few columns there are. */
const MAX_CELL_PX = 24;
/**
 * A week a column, so roles stack into a shape read at a glance instead of
 * scattering one square a day across months.
 */
const DAYS_PER_COLUMN = 7;
/** About how wide one character of an axis label draws, a little generous. */
const AXIS_CHARACTER_PX = 7;
/** The least width the field draws at, and what a phone is assumed to give. */
const NARROW_FIELD_PX = 320;
/** Narrow screens fit fewer axis labels. */
const NARROW = "(max-width: 1023px)";

function subscribeNarrow(notify: () => void): () => void {
  if (typeof window.matchMedia !== "function") {
    return () => undefined;
  }
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

const isNarrow = (): boolean =>
  typeof window.matchMedia === "function" && window.matchMedia(NARROW).matches;

const noop = (): (() => void) => () => undefined;

/**
 * Where a role is, without the country every Buffalo listing repeats:
 * "Buffalo, NY, USA; Chicago, IL, USA" reads "Buffalo, NY; Chicago, IL".
 */
export function placeLabel(place: string): string {
  return place.replace(/,\s*(USA|United States)(?=\s*(;|$))/gu, "");
}

/**
 * Under this many roles the field is a few squares in a wide empty band, so
 * the list stands alone.
 */
const MIN_ROLES_FOR_FIELD = 5;

/** The day a posting says it went up, as /jobs rows write it ("Dec 20"). */
const postedLabel = (role: OpenRole): string =>
  role.postedAt
    ? formatBuffaloDate(role.postedAt, { month: "short", year: undefined })
    : "—";

/** A record id as an id attribute: no whitespace. */
const rowId = (role: OpenRole): string => role.id.replace(/\s+/gu, "_");

/** The two edges of a stretch of columns; either may be the left one. */
interface Band {
  readonly anchor: number;
  readonly head: number;
}

const span = (band: Band) => ({
  from: Math.min(band.anchor, band.head),
  to: Math.max(band.anchor, band.head),
});

/** The words above the list for whatever stretch is chosen. */
function stretchWords(
  marks: readonly FieldMark[],
  band: Band | null,
  historyStart: string | null,
  total: number,
): string {
  const noun = (count: number) => (count === 1 ? "role" : "roles");
  if (!band) {
    return `All ${total.toLocaleString("en-US")} ${noun(total)}`;
  }
  if (marks.length === 0) {
    return "No roles in this stretch";
  }
  const days = marks
    .filter((mark) => mark.age !== "floor")
    .map((mark) => mark.role.days!);
  if (days.length === 0) {
    return `${marks.length} ${noun(marks.length)} up since before ${historyStart ? shortDay(historyStart) : "reading began"}`;
  }
  const low = Math.min(...days);
  const high = Math.max(...days);
  const floors = marks.length - days.length > 0;
  const range = floors ? `${low}+` : low === high ? `${low}` : `${low}–${high}`;
  return `${marks.length} ${noun(marks.length)} up ${range} ${range === "1" ? "day" : "days"}`;
}

interface AxisLabel {
  readonly at: number;
  readonly words: string;
  /** Set against the right edge, because it sits at the far end of the field. */
  readonly end?: true;
}

/** Words along the day axis, dropped where they would run into each other. */
function axisLabels(
  field: RoleField,
  historyStart: string | null,
  widthPx: number,
): AxisLabel[] {
  const labels: AxisLabel[] = [];
  const candidates: [number, string][] = [
    [0, "Today"],
    [7, "1 week"],
    [14, "2 weeks"],
    [30, "1 month"],
    [60, "2 months"],
    [90, "3 months"],
  ];
  for (const [days, words] of candidates) {
    const column = days / field.daysPerColumn;
    if (column < field.dayColumns) {
      labels.push({ at: column / field.columns, words });
    }
  }
  if (field.floorStart !== null && historyStart) {
    labels.push({
      at: field.floorStart / field.columns,
      words: `Up before ${shortDay(historyStart)}`,
      end: true,
    });
  }
  const room = (label: AxisLabel) => label.words.length * AXIS_CHARACTER_PX;
  const left = (label: AxisLabel) =>
    label.end ? widthPx - room(label) : label.at * widthPx;
  const kept: AxisLabel[] = [];
  for (const label of labels) {
    const runsInto = (previous: AxisLabel | undefined) =>
      previous !== undefined &&
      left(previous) + room(previous) + AXIS_CHARACTER_PX > left(label);
    if (label.end) {
      // The end label is the more specific: it beats the week marks under it.
      while (runsInto(kept.at(-1))) {
        kept.pop();
      }
    } else if (runsInto(kept.at(-1))) {
      continue;
    }
    kept.push(label);
  }
  return kept;
}

function sortedForList(
  marks: readonly FieldMark[],
  undated: readonly OpenRole[],
) {
  const rows = [...marks]
    .sort(
      (left, right) =>
        Number(left.age === "floor") - Number(right.age === "floor") ||
        left.role.days! - right.role.days! ||
        left.role.title.localeCompare(right.role.title),
    )
    .map((mark) => mark.role);
  return [...rows, ...undated];
}

/**
 * An employer's open roles on one field: a square per role, placed by how
 * long it has been up. Drag across the field (or use the arrow keys on it) to
 * list just that stretch; press a square or a row for the role itself.
 */
export function OpenRoles({
  read,
  moreHref = null,
}: {
  readonly read: OpenRolesRead;
  /** The employer's jobs page, for pay and locations across every opening. */
  readonly moreHref?: string | null;
}) {
  const ids = useId();
  const narrow = useSyncExternalStore(subscribeNarrow, isNarrow, () => false);
  const drawn = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

  const dated = useMemo(
    () => read.roles.filter((role) => role.days !== null),
    [read.roles],
  );
  const undated = useMemo(
    () => read.roles.filter((role) => role.days === null),
    [read.roles],
  );
  const field = useMemo(() => {
    if (
      dated.length < MIN_ROLES_FOR_FIELD ||
      !read.asOf ||
      !read.historyStart
    ) {
      return null;
    }
    const spanDays = Math.max(
      Math.ceil(
        (Date.parse(read.asOf) - Date.parse(read.historyStart)) / DAY_MS,
      ),
      ...dated.map((role) => role.days!),
    );
    return roleField(dated, {
      spanDays,
      unreadDays: read.unreadDays,
      preferredDaysPerColumn: DAYS_PER_COLUMN,
    });
  }, [dated, read.asOf, read.historyStart, read.unreadDays]);

  const fieldMaxPx = Math.max(
    (field?.columns ?? 0) * MAX_CELL_PX,
    NARROW_FIELD_PX,
  );
  const fieldPx = narrow ? NARROW_FIELD_PX : fieldMaxPx;

  const [band, setBand] = useState<Band | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [shown, setShown] = useState(ROWS_SHOWN);
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const opener = useRef<HTMLElement | null>(null);

  const inStretch = useMemo(
    () => (field && band ? marksInBand(field, span(band)) : null),
    [field, band],
  );
  const rows = useMemo(
    () =>
      field
        ? inStretch
          ? sortedForList(inStretch, [])
          : sortedForList(field.marks, undated)
        : read.roles,
    [field, inStretch, undated, read.roles],
  );
  const selected = read.roles.find((role) => role.id === selectedId) ?? null;
  const inView = useMemo(
    () => new Set(inStretch?.map((mark) => mark.role.id)),
    [inStretch],
  );

  const choose = useCallback((role: OpenRole, from: HTMLElement | null) => {
    opener.current = from;
    setSelectedId(role.id);
  }, []);
  const close = useCallback(() => {
    setSelectedId(null);
    opener.current?.focus();
  }, []);

  useEffect(() => {
    if (selectedId === null) {
      return;
    }
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selectedId, close]);

  const column = (event: PointerEvent<SVGSVGElement>): number => {
    const box = svg.current!.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    return Math.max(
      0,
      Math.min(field!.columns - 1, Math.floor(x * field!.columns)),
    );
  };
  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (!field || (event.target as Element).closest("[data-mark]")) {
      return;
    }
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    const at = column(event);
    setBand({ anchor: at, head: at });
  };
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (dragging.current) {
      const head = column(event);
      setBand((current) => (current ? { ...current, head } : current));
    }
  };
  const onPointerUp = () => {
    dragging.current = false;
  };

  const onFieldKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!field) {
      return;
    }
    const last = field.columns - 1;
    const clamp = (value: number) => Math.max(0, Math.min(last, value));
    const move = (to: number) =>
      setBand((current) => {
        const head = clamp(to);
        return event.shiftKey && current
          ? { ...current, head }
          : { anchor: head, head };
      });
    switch (event.key) {
      case "ArrowRight":
        move(band ? band.head + 1 : 0);
        break;
      case "ArrowLeft":
        move(band ? band.head - 1 : last);
        break;
      case "Home":
        move(0);
        break;
      case "End":
        move(last);
        break;
      case "Escape":
        if (!band) {
          return;
        }
        setBand(null);
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  const median = read.closedMedian;
  const dayLeft = (days: number) =>
    days / field!.daysPerColumn / field!.columns;
  const width = field ? field.columns * STEP : 0;
  const height = field ? Math.max(1, field.rows) * STEP : 0;
  const words = stretchWords(
    inStretch ?? [],
    band,
    read.historyStart,
    read.roles.length,
  );
  const listed = rows.slice(0, shown);

  return (
    <section className={styles["board"]} aria-labelledby="organization-jobs">
      <h2 id="organization-jobs" className={styles["sentence"]}>
        {rolesSentence(read)}
      </h2>

      {field && drawn ? (
        <div
          className={styles["fieldWrap"]}
          style={{
            maxWidth: `${fieldMaxPx}px`,
          }}
        >
          {median ? (
            <p
              className={styles["median"]}
              data-flip={dayLeft(median.days) > 0.6 || undefined}
              style={{ "--at": dayLeft(median.days) } as CSSProperties}
            >
              <strong>
                Median {median.days.toLocaleString("en-US")}{" "}
                {median.days === 1 ? "day" : "days"} up
              </strong>
              <span>
                from {median.postings.toLocaleString("en-US")} closed postings
              </span>
            </p>
          ) : null}
          <div
            className={styles["field"]}
            role="slider"
            tabIndex={0}
            aria-label="Open roles by days up. Arrow keys pick a stretch, Shift widens it."
            aria-orientation="horizontal"
            aria-valuemin={0}
            aria-valuemax={field.columns - 1}
            aria-valuenow={band ? band.head : 0}
            aria-valuetext={words}
            onKeyDown={onFieldKey}
          >
            <svg
              ref={svg}
              viewBox={`0 0 ${width} ${height}`}
              aria-hidden="true"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              {field.unreadColumns.map((at) => (
                <rect
                  key={`unread-${at}`}
                  className={styles["unread"]}
                  x={at * STEP}
                  y={0}
                  width={STEP}
                  height={height}
                />
              ))}
              {median ? (
                <rect
                  className={styles["medianRule"]}
                  x={
                    Math.min(
                      field.dayColumns * STEP,
                      (median.days / field.daysPerColumn) * STEP,
                    ) - 1
                  }
                  y={0}
                  width={2}
                  height={height}
                />
              ) : null}
              {band ? (
                <rect
                  className={styles["band"]}
                  x={span(band).from * STEP}
                  y={0}
                  width={(span(band).to - span(band).from + 1) * STEP}
                  height={height}
                  rx={4}
                />
              ) : null}
              {field.marks.map((mark) => (
                <rect
                  key={mark.role.id}
                  data-mark=""
                  data-age={mark.age}
                  data-selected={mark.role.id === selectedId || undefined}
                  data-dim={
                    (inStretch && !inView.has(mark.role.id)) || undefined
                  }
                  className={styles["mark"]}
                  x={mark.column * STEP + (STEP - SQUARE) / 2}
                  y={height - (mark.row + 1) * STEP + (STEP - SQUARE) / 2}
                  width={SQUARE}
                  height={SQUARE}
                  rx={2}
                  onClick={() => choose(mark.role, null)}
                >
                  <title>
                    {mark.role.title}, up {ageWords(mark.role)}
                  </title>
                </rect>
              ))}
            </svg>
          </div>
          <div className={styles["axis"]} aria-hidden="true">
            {axisLabels(field, read.historyStart, fieldPx).map((label) => (
              <span
                key={label.words}
                data-end={label.end}
                style={label.end ? undefined : { left: `${label.at * 100}%` }}
              >
                {label.words}
              </span>
            ))}
          </div>
          {field.unreadColumns.length > 0 ? (
            <p className={styles["note"]}>
              Shaded weeks are ones we didn’t read, not weeks with nothing
              posted.
            </p>
          ) : null}
        </div>
      ) : null}

      <div className={styles["listHead"]}>
        <h3 aria-live="polite">{words}</h3>
        {band ? (
          <Button
            variant="surface"
            className={styles["quiet"]}
            onClick={() => setBand(null)}
          >
            Show all
          </Button>
        ) : null}
      </div>
      <ol className={styles["list"]}>
        {listed.map((role) => (
          <li key={role.id}>
            <a
              className={styles["row"]}
              href={role.href}
              aria-labelledby={`${ids}-${rowId(role)}-title`}
              aria-describedby={`${ids}-${rowId(role)}-detail`}
              data-selected={role.id === selectedId || undefined}
              aria-haspopup="dialog"
              onClick={(event: MouseEvent<HTMLAnchorElement>) => {
                // A plain click opens the sheet; a new-tab click still reaches the posting.
                if (
                  event.button === 0 &&
                  !event.metaKey &&
                  !event.ctrlKey &&
                  !event.shiftKey &&
                  !event.altKey
                ) {
                  event.preventDefault();
                  choose(role, event.currentTarget);
                }
              }}
            >
              <span
                id={`${ids}-${rowId(role)}-title`}
                className={styles["title"]}
              >
                {role.title}
              </span>
              <span id={`${ids}-${rowId(role)}-detail`} hidden>
                {[
                  role.place,
                  role.pay,
                  role.said,
                  role.postedAt ? `Posted ${postedLabel(role)}` : null,
                ]
                  .filter(Boolean)
                  .join(". ")}
              </span>
              <span className={styles["place"]}>{placeLabel(role.place)}</span>
              {role.said ? (
                <span className={styles["said"]}>{role.said}</span>
              ) : null}
              <span className={styles["pay"]}>
                {role.pay ? shortPay(role.pay) : null}
              </span>
              <span className={styles["age"]}>{postedLabel(role)}</span>
            </a>
          </li>
        ))}
      </ol>
      <div className={styles["after"]}>
        {rows.length > shown ? (
          <Button
            variant="surface"
            className={styles["quiet"]}
            onClick={() => setShown(rows.length)}
          >
            Show {(rows.length - shown).toLocaleString("en-US")} more
          </Button>
        ) : null}
        {moreHref ? (
          <a className={styles["more"]} href={moreHref}>
            Pay and locations for jobs at {read.organizationName}
          </a>
        ) : null}
      </div>

      {selected ? (
        <RoleSheet
          key={selected.id}
          role={selected}
          read={read}
          onClose={close}
        />
      ) : null}
    </section>
  );
}
