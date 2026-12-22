import { mapIdentity } from "./contracts";

import { addedPathSchema } from "@/listings/item";

/*
 * One saved thing, one id. The map saves an item by its map id
 * (`event:<id>`, `organization:<id>`); a page saves by its own address. An
 * event's page and its map item spell the same id, so an event saved from
 * both is one save. The map has no item for a single job or a program, so
 * `job:` and `funding:` belong to pages alone.
 */

const SECTIONS = [
  ["event:", "/events/"],
  ["job:", "/jobs/"],
  ["funding:", "/funding/"],
] as const;
const NIGHT_ID = "tuesdays";
const NIGHT_PATH = "/tuesdays";

/** The id a page is saved under, or null when it isn't something to save. */
export function savedIdOf(path: string): string | null {
  if (!addedPathSchema.safeParse(path).success) {
    return null;
  }
  if (path === NIGHT_PATH) {
    return NIGHT_ID;
  }
  const section = SECTIONS.find(([, start]) => path.startsWith(start));
  const id = section ? section[0] + path.slice(section[1].length) : null;
  return mapIdentity.safeParse(id).success ? id : null;
}

/** The page a saved id names, or null for an item only the map has. */
export function savedPathOf(id: string): string | null {
  if (id === NIGHT_ID) {
    return NIGHT_PATH;
  }
  const section = SECTIONS.find(([prefix]) => id.startsWith(prefix));
  const path = section ? section[1] + id.slice(section[0].length) : null;
  return addedPathSchema.safeParse(path).success ? path : null;
}

/** Whether the map can hold this id: everything but a single job or program. */
export const onMap = (id: string): boolean =>
  id !== NIGHT_ID && !id.startsWith("job:") && !id.startsWith("funding:");
