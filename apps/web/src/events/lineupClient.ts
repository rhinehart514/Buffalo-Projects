// The lineup from the browser: read it, take and give back a spot, and the
// host's moves. Client-safe: no Node, no storage beyond this browser's own
// record of the spots it took.

import { z } from "zod";

import { getIdToken } from "@/lib/http/getIdToken";

export const publicLineupSchema = z.object({
  entries: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      link: z.string().nullable(),
      about: z.string(),
    }),
  ),
  nowId: z.string().nullable(),
  done: z.boolean(),
  open: z.boolean(),
  full: z.boolean(),
  slotMinutes: z.number(),
  canHost: z.boolean(),
});
export type LineupView = z.infer<typeof publicLineupSchema>;

const spotSchema = z.object({ id: z.string(), token: z.string() });
export type HeldSpot = z.infer<typeof spotSchema>;
const errorSchema = z.object({ error: z.string() });

export type LineupMove =
  | { op: "move"; id: string; to: number }
  | { op: "next" }
  | { op: "previous" }
  | { op: "remove"; id: string };

export class LineupError extends Error {}

function path(eventId: string): string {
  return `/api/events/${encodeURIComponent(eventId)}/lineup`;
}

async function headers(): Promise<Headers> {
  const result = new Headers({ "content-type": "application/json" });
  const token = await getIdToken().catch(() => null);
  if (token) {
    result.set("authorization", `Bearer ${token}`);
  }
  return result;
}

async function answer<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const said = errorSchema.safeParse(body);
    throw new LineupError(
      said.success ? said.data.error : "That didn’t go through. Try again.",
    );
  }
  return schema.parse(body);
}

export async function readLineup(eventId: string): Promise<LineupView> {
  const response = await fetch(path(eventId), {
    cache: "no-store",
    headers: await headers(),
  });
  return answer(response, publicLineupSchema);
}

export async function takeSpot(
  eventId: string,
  name: string,
  link: string,
  website: string,
): Promise<HeldSpot> {
  const response = await fetch(path(eventId), {
    method: "POST",
    headers: await headers(),
    body: JSON.stringify({ name, link, website }),
  });
  return answer(response, spotSchema);
}

export async function giveSpotBack(
  eventId: string,
  spot: HeldSpot,
): Promise<void> {
  const response = await fetch(path(eventId), {
    method: "DELETE",
    headers: await headers(),
    body: JSON.stringify(spot),
  });
  await answer(response, z.object({ status: z.string() }));
}

export async function moveLineup(
  eventId: string,
  move: LineupMove,
): Promise<LineupView> {
  const response = await fetch(path(eventId), {
    method: "PATCH",
    headers: await headers(),
    body: JSON.stringify(move),
  });
  return answer(response, publicLineupSchema);
}

const heldSchema = z.array(spotSchema);

function heldKey(eventId: string): string {
  return `bp.lineup.${eventId}`;
}

/** The spots this browser took, so it can give them back. */
export function heldSpots(eventId: string): HeldSpot[] {
  try {
    const parsed = heldSchema.safeParse(
      JSON.parse(window.localStorage.getItem(heldKey(eventId)) ?? "[]"),
    );
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export function rememberSpots(eventId: string, spots: HeldSpot[]): void {
  try {
    window.localStorage.setItem(heldKey(eventId), JSON.stringify(spots));
  } catch {
    // A private window keeps no record; the spot still counts.
  }
}
