// What the dock is given.
import type { PersonRef } from "../tableModel";
import { VIEWS, VIEW_KEYS, viewHref, type View } from "../view";

export type DockHref = "/app" | "/app/team";

/**
 * Two places: Projects and Team. People and Calls are ways of looking at the
 * same days on Projects (keys 1 2 3 there), so the dock has no place for them.
 */
export interface DockItem {
  readonly href: DockHref;
  readonly label: string;
  /** The single key that jumps there (shown as a hint; Screen wires it). */
  readonly hint: string;
}

export const DOCK_ITEMS: readonly DockItem[] = [
  { href: "/app", label: "Projects", hint: "1" },
  { href: "/app/team", label: "Team", hint: "4" },
];

/**
 * Where a number key goes. 1 2 3 are the views of Projects, 4 is Team; on
 * Projects a view switches in place, anywhere else it opens /app on that view.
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
