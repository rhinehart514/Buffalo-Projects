import { type AroundItem, addedPathSchema } from "@/listings/item";

// What a project's people added to it from Buffalo's own pages: a job,
// an event or a funding program, named by the address of its page here. Safe
// in the browser and on the server.

/** At most this many carried into a new project by a link. */
export const PICKS_MAX = 12;
/** At most this many on one project. */
export const ADDED_MAX = 100;

export type AddedItem = AroundItem & {
  readonly addedAt: string;
  /**
   * `moved`: its date changed since it was added; `gone`: its source took it
   * down; `unchecked`: it isn't listed here now and no source showed why.
   */
  readonly state: "open" | "moved" | "gone" | "unchecked";
  /** For `unchecked`, when its source last listed it; null when not known. */
  readonly seenAt?: string | null;
};

export interface AddedRead {
  readonly added: readonly AddedItem[];
}

/** At most this many projects in one POST /api/projects/added. */
export const ADDED_PROJECTS_MAX = 200;

/** By project: one that can't be read, or didn't load, is left out. */
export interface AddedAcrossRead {
  readonly added: Readonly<Record<string, readonly AddedItem[]>>;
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
