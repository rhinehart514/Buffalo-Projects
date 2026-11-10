import { DOOR_STALE_DAYS, DOORS, type Door } from "./catalog";

import type { PaperKind } from "@/papers/contracts";
import type { WantKind } from "@/wants/contracts";

/**
 * Which doors are open to one person, in the order they matter to them. Pure:
 * what they said they want, the papers they hold and the day all come in.
 */

export interface OpenDoor {
  readonly door: Door;
  /** Papers the door asks for that the person doesn't hold. Empty when ready. */
  readonly missing: readonly PaperKind[];
  /** True when the source hasn't been re-read lately: shown, figure withheld. */
  readonly old: boolean;
}

const DAY_MS = 86_400_000;

export function openDoors(input: {
  readonly wants: readonly WantKind[];
  readonly held: ReadonlySet<PaperKind>;
  readonly todayIso: string;
  readonly doors?: readonly Door[];
}): OpenDoor[] {
  const today = Date.parse(`${input.todayIso}T12:00:00Z`);
  // Someone who hasn't said what they want sees nothing chosen for them.
  const rank = (door: Door) => {
    const places = door.wants
      .map((want) => input.wants.indexOf(want))
      .filter((place) => place >= 0);
    return places.length > 0 ? Math.min(...places) : -1;
  };
  return (input.doors ?? DOORS)
    .map((door) => ({
      door,
      place: rank(door),
      missing: door.needs.filter((paper) => !input.held.has(paper)),
      old:
        (today - Date.parse(`${door.source.readOn}T12:00:00Z`)) / DAY_MS >
        DOOR_STALE_DAYS,
    }))
    .filter((item) => item.place >= 0)
    .sort(
      (a, b) =>
        a.place - b.place ||
        a.missing.length - b.missing.length ||
        a.door.needs.length - b.door.needs.length,
    )
    .map(({ door, missing, old }) => ({ door, missing, old }));
}

/** Wants the catalog has no verified door for yet, so Home can say so plainly. */
export function wantsWithoutDoors(
  wants: readonly WantKind[],
  doors: readonly Door[] = DOORS,
): WantKind[] {
  return wants.filter(
    (want) => !doors.some((door) => door.wants.includes(want)),
  );
}
