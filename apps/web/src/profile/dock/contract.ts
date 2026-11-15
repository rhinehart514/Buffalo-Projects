// What the dock is given.
import type { PersonRef } from "../tableModel";
import { VIEWS, VIEW_KEYS, viewHref, type View } from "../view";

export type DockHref = "/app" | "/app/team";

/**
 * Two places: Home and Team. Home opens on This week; Projects, People and
 * Calls are other ways of looking at the same days there (keys 1–4), so the
 * dock has no place for them.
 */
export interface DockItem {
  readonly href: DockHref;
  readonly label: string;
  /** The single key that jumps there (shown as a hint; Screen wires it). */
  readonly hint: string;
}

export const DOCK_ITEMS: readonly DockItem[] = [
  { href: "/app", label: "Home", hint: "1" },
  { href: "/app/team", label: "Team", hint: "5" },
];

/**
 * Where a number key goes. 1–4 are the views of Home (This week, Projects,
 * People, Calls), 5 is Team; on Home a view switches in place, anywhere else
 * it opens /app on that view.
 */
export function keyTarget(
  key: string,
):
  | { readonly view: View; readonly href: string }
  | { readonly href: DockHref }
  | null {
  const view = VIEWS.find((one) => VIEW_KEYS[one] === key);
  if (view) {
    return { view, href: viewHref(view) };
  }
  const item = DOCK_ITEMS.find((one) => one.hint === key);
  return item ? { href: item.href } : null;
}

export interface DockProps {
  readonly items: readonly DockItem[];
  /** The current pathname, to mark where you are. */
  readonly pathname: string;
  /** The signed-in person; undefined while their record loads. */
  readonly you: PersonRef | undefined;
}
