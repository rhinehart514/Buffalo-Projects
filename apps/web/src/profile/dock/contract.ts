// What the dock is given.
import type { PersonRef } from "../tableModel";

export type DockHref = "/app" | "/app/team";

/** Two places: Projects (the board) and Team. */
export interface DockItem {
  readonly href: DockHref;
  readonly label: string;
  /** The single key that jumps there (shown as a hint; Screen wires it). */
  readonly hint: string;
}

export const DOCK_ITEMS: readonly DockItem[] = [
  { href: "/app", label: "Projects", hint: "1" },
  { href: "/app/team", label: "Team", hint: "2" },
];

/** Where a number key goes: 1 is Projects, 2 is Team. */
export function keyTarget(key: string): { readonly href: DockHref } | null {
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
