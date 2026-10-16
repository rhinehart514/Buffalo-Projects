import { z } from "zod";

/**
 * Outbound links to a listing's source go through `/go/<kind>/<id>` so one
 * aggregate daily counter can record the click. The redirect only ever sends
 * people to a URL already in our published data; this module only builds and
 * parses the internal path.
 */
export const OutboundKindSchema = z.enum(["job", "event"]);
export type OutboundKind = z.infer<typeof OutboundKindSchema>;

/** `apply` is where a person acts; `source` is the page we read the listing from. */
export const OutboundTargetSchema = z.enum(["apply", "source"]);
export type OutboundTarget = z.infer<typeof OutboundTargetSchema>;

export interface OutboundRequest {
  readonly kind: OutboundKind;
  /** A job's detail slug or an event's id, as in its detail path. */
  readonly id: string;
  readonly to: OutboundTarget;
}

const MAX_ID_LENGTH = 300;

/**
 * The redirect path for a listing. `id` is the job detail slug (the segment
 * after `/jobs/`) or the event id (the segment after `/events/`).
 */
export function outboundPath(
  kind: OutboundKind,
  id: string,
  to: OutboundTarget = "apply",
): string {
  const path = `/go/${kind}/${encodeURIComponent(id)}`;
  return to === "apply" ? path : `${path}?to=${to}`;
}

/** The redirect path for a detail path such as `/jobs/<slug>` or `/events/<id>`, or null. */
export function outboundPathForDetail(
  detailPath: string,
  to: OutboundTarget = "apply",
): string | null {
  const match = /^\/(jobs|events)\/([^/?#]+)$/.exec(detailPath);
  if (!match?.[1] || !match[2]) {
    return null;
  }
  const kind: OutboundKind = match[1] === "jobs" ? "job" : "event";
  return outboundPath(kind, decodeURIComponent(match[2]), to);
}

/**
 * Parses route params. Next.js hands dynamic segments over still
 * percent-encoded in some runtimes and decoded in others; decoding a value
 * with no `%` is a no-op, so both arrive at the same id.
 */
export function parseOutboundRequest(
  kind: string,
  rawId: string,
  to: string | null,
): OutboundRequest | null {
  const parsedKind = OutboundKindSchema.safeParse(kind);
  const parsedTo = OutboundTargetSchema.safeParse(to ?? "apply");
  if (!parsedKind.success || !parsedTo.success) {
    return null;
  }
  let id: string;
  try {
    id = rawId.includes("%") ? decodeURIComponent(rawId) : rawId;
  } catch {
    return null;
  }
  id = id.trim();
  if (!id || id.length > MAX_ID_LENGTH || /[\s/]/.test(id)) {
    return null;
  }
  return { kind: parsedKind.data, id, to: parsedTo.data };
}
