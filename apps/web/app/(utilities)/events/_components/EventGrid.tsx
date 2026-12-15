import styles from "./EventGrid.module.css";
import { eventRowAction } from "./eventRowAction";
import { peekEvent } from "./peekEvent";

import { Link } from "@/components/common/Link";
import {
  Grid,
  type GridColumn,
  type GridRow,
} from "@/components/patterns/Grid";
import { CoverImage } from "@/components/ui/CoverImage";
import type { EventListRow } from "@/events/topicPages";

type EventColumn =
  | "date"
  | "time"
  | "event"
  | "venue"
  | "host"
  | "admission"
  | "source";

const EVENT_COLUMNS: readonly GridColumn<EventColumn>[] = [
  {
    key: "date",
    header: "Date",
    width: "sm",
    sortable: true,
    phone: "side",
  },
  { key: "time", header: "Time", width: "md" },
  {
    key: "event",
    header: "Event",
    width: "fill",
    sortable: true,
    phone: "title",
  },
  { key: "venue", header: "Venue", width: "md", sortable: true },
  {
    key: "host",
    header: "Host",
    width: "md",
    sortable: true,
    hideBelow: "md",
  },
  { key: "admission", header: "Admission", width: "xs", hideBelow: "lg" },
  {
    key: "source",
    header: "Source",
    width: "sm",
    hideBelow: "lg",
    phone: "hide",
  },
];

/**
 * Under a day's heading the date is said once, above, and the first column
 * names the row: the event, then when it starts.
 */
const DAY_COLUMNS: readonly GridColumn<EventColumn>[] = [
  "event",
  "time",
  "venue",
  "host",
  "admission",
  "source",
].map((key) => EVENT_COLUMNS.find((column) => column.key === key)!);

const ADMISSION = { free: "Free", paid: "Paid" } as const;

function eventRow(
  row: EventListRow,
  repeats: readonly EventListRow[] = [],
): GridRow<EventColumn> {
  const action = eventRowAction(row);
  return {
    id: row.id,
    label: `${row.name}, ${row.dateLabel}`,
    href: row.path,
    cells: {
      date: row.dateLabel,
      // What the source said, or that it said nothing; never a default.
      time: row.timeLabel ?? (
        <span className={styles["quiet"]}>No time listed</span>
      ),
      event: <Link href={row.path}>{row.name}</Link>,
      venue: repeats.length ? (
        <>
          {row.venue} <span className={styles["quiet"]}>+{repeats.length}</span>
        </>
      ) : (
        (row.venue ?? "")
      ),
      host: row.hostPath ? (
        <Link href={row.hostPath}>{row.host}</Link>
      ) : (
        row.host
      ),
      // Only what the source stated; never an amount.
      admission: row.admission ? ADMISSION[row.admission] : "",
      source: row.source ?? "",
    },
    sort: {
      date: row.date,
      event: row.name,
      venue: row.venue,
      host: row.host,
    },
    // The host's own picture when it published one; no stand-in letter.
    pictures: row.imagePath
      ? {
          event: (
            <span className={styles["cover"]} aria-hidden="true">
              <CoverImage src={row.imagePath} host={row.host} sizes="24px" />
            </span>
          ),
        }
      : {},
    actions: action ? [action] : [],
    rows: repeats.map((repeat) => eventRow(repeat)),
  };
}

/**
 * One program at several branches on one day ("Make a Holiday Card!" at two
 * libraries) folds under its first listing, so different events rise. Only
 * the same name at the same stated time folds; each still has its own row.
 */
function foldRepeats(rows: readonly EventListRow[]): GridRow<EventColumn>[] {
  const byKey = new Map<string, EventListRow[]>();
  for (const row of rows) {
    const key = `${row.date}|${row.timeLabel ?? ""}|${row.name.trim().toLowerCase()}`;
    byKey.set(key, [...(byKey.get(key) ?? []), row]);
  }
  return [...byKey.values()].map(([first, ...repeats]) =>
    eventRow(first!, repeats),
  );
}

/**
 * Events as a dense grid: when, what, where and who, with the organizer's
 * page on each row. A row opens the event beside the grid; its own page
 * still renders in full at the same address.
 */
export function EventGrid({
  label,
  rows,
  oneDay = false,
  empty,
}: {
  label: string;
  rows: readonly EventListRow[];
  /** Every row is on one day the heading names: no Date column. */
  oneDay?: boolean;
  empty?: { readonly title: string; readonly description?: string };
}) {
  return (
    <Grid
      label={label}
      columns={oneDay ? DAY_COLUMNS : EVENT_COLUMNS}
      rows={foldRepeats(rows)}
      empty={empty}
      peek={peekEvent}
    />
  );
}
