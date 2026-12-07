import type { GridAction } from "@/components/patterns/Grid";
import { outboundPathForDetail } from "@/lib/outboundLinks";

/**
 * The organizer's page, counted through `/go/`. Called "Event page", never
 * RSVP: most sources publish a page about the event, not a ticket. The grid
 * and the peek both offer it, so it lives apart from either.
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
