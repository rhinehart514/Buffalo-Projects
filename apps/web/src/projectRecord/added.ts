import { z } from "zod";

// What a project's people added to it from Buffalo's own pages (12/21): a job,
// an event or a funding program, named by the address of its page here. Safe
// in the browser and on the server.

/** The page of something that can be added: one listing, never a list of them. */
export const addedPathSchema = z
  .string()
  .max(300)
  .regex(/^(?:\/(?:jobs|events|funding)\/[a-z0-9][a-z0-9-]*|\/tuesdays)$/u);

/** At most this many carried into a new project by a link. */
export const PICKS_MAX = 12;
/** At most this many on one project. */
export const ADDED_MAX = 100;

export const aroundItemSchema = z.object({
  path: addedPathSchema,
  kind: z.enum(["job", "event", "funding"]),
  title: z.string(),
  organization: z.string(),
  /** The day it happens or closes, YYYY-MM-DD; null when the source gives none. */
  date: z.iso.date().nullable(),
  /** The amount or pay its source states; null when it states none. */
  detail: z.string().nullable(),
});
export type AroundItem = z.infer<typeof aroundItemSchema> & {
  /** The organization's own logo, when we hold one. */
  readonly mark?: string | null | undefined;
};

export type AddedItem = AroundItem & {
  readonly addedAt: string;
  /** `moved`: its date changed since it was added; `gone`: its source took it down. */
  readonly state: "open" | "moved" | "gone";
};

export interface AddedRead {
  readonly added: readonly AddedItem[];
}

/** The pages a link carries (`with=/jobs/a,/funding/b`): each once, at most PICKS_MAX. */
export function picksOf(value: string): string[] {
  const paths = value
    .split(",")
    .map((path) => path.trim())
    .filter((path) => addedPathSchema.safeParse(path).success);
  return [...new Set(paths)].slice(0, PICKS_MAX);
}

/** The same start link, carrying what was picked. */
export function withPicks(href: string, paths: readonly string[]): string {
  return paths.length
    ? `${href}${href.includes("?") ? "&" : "?"}with=${paths.map(encodeURIComponent).join(",")}`
    : href;
}
