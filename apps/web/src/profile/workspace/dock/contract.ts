// What every dock candidate is given, and what it must export.
import type { PersonRef } from "../tableModel";

export type DockHref = "/app" | "/app/people" | "/app/calls" | "/app/team";

export interface DockItem {
  readonly href: DockHref;
  readonly label: string;
  /** The single key that jumps there (shown as a hint; Screen wires it). */
  readonly hint: string;
}

export const DOCK_ITEMS: readonly DockItem[] = [
  { href: "/app", label: "Projects", hint: "1" },
  { href: "/app/people", label: "People", hint: "2" },
  { href: "/app/calls", label: "Calls", hint: "3" },
  { href: "/app/team", label: "Team", hint: "4" },
];

export interface DockProps {
  readonly items: readonly DockItem[];
  /** The current pathname, to mark where you are. */
  readonly pathname: string;
  /** The signed-in person; undefined while their record loads. */
  readonly you: PersonRef | undefined;
}
