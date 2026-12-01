import Link from "next/link";

import styles from "./EventGrid.module.css";
import { peekEvent } from "./peekEvent";

import {
  Grid,
  type GridAction,
  type GridColumn,
  type GridRow,
} from "@/components/patterns/Grid";
import { CoverImage } from "@/components/ui/CoverImage";
import type { EventListRow } from "@/events/topicPages";
import { outboundPathForDetail } from "@/lib/outboundLinks";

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
 * The organizer's page, counted through `/go/`. Called "Event page", never
 * RSVP: most sources publish a page about the event, not a ticket.
 */
export function eventRowAction(row: {
  readonly path: string;
  readonly organizerUrl: string | null;
}): (GridAction & { outbound: { goPath: string | null } }) | null {
  return row.organizerUrl
    ? {
        label: "Event page ↗",
        href: row.organizerUrl,
        outbound: { goPath: outboundPathForDetail(row.path) },
      }
    : null;
}

const ADMISSION = { free: "Free", paid: "Paid" } as const;

function eventRow(row: EventListRow): GridRow<EventColumn> {
  const action = eventRowAction(row);
  return {
    id: row.id,
    label: `${row.name}, ${row.dateLabel}`,
    href: row.path,
    cells: {
      date: row.dateLabel,
      // Blank when the source gave no time; never a default.
      time: row.timeLabel ?? "",
      event: <Link href={row.path}>{row.name}</Link>,
      venue: row.venue ?? "",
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
    pictures: {
      // The host's own picture, else the host's letter, as on its page.
      event: (
        <span className={styles["cover"]} aria-hidden="true">
          <CoverImage src={row.imagePath} host={row.host} sizes="24px" />
        </span>
      ),
    },
    actions: action ? [action] : [],
  };
}

/**
 * Events as a dense grid: when, what, where and who, with the organizer's
 * page on each row. A row opens the event beside the grid; its own page
 * still renders in full at the same address.
 */
export function EventGrid({
  label,
  rows,
  empty,
}: {
  label: string;
  rows: readonly EventListRow[];
  empty?: { readonly title: string; readonly description?: string };
}) {
  return (
    <Grid
      label={label}
      columns={EVENT_COLUMNS}
      rows={rows.map(eventRow)}
      empty={empty}
      peek={peekEvent}
    />
  );
}
