/**
 * What the signed-in profile surfaces are given to draw. These are view
 * models: every string is already the words to show. A surface never reads
 * storage, so the same component renders a fixture, an emulator account or
 * production.
 */

import type { OpenDoor } from "@/doors/open";
import type { PaperKind } from "@/papers/contracts";

export type {
  PendingQuestion,
  SideNote,
  Tone,
} from "@/exchanges/betweenContract";

/** One line: what it is, a quiet second line, a figure, one way in. */
export interface TableRow {
  readonly id: string;
  readonly lead: string;
  readonly detail?: string | undefined;
  /** What is missing or wrong, in the words to show. */
  readonly note?: string | undefined;
  readonly figure?: string | undefined;
  readonly action?: { readonly label: string; readonly href: string };
}

/** One paper a door asks for, with whether the person says they hold it. */
export interface PaperRow {
  readonly kind: PaperKind;
  readonly name: string;
  readonly what: string;
  /** "Held", "Not yet", or that it ran out: the word is the state. */
  readonly word: string;
  readonly tone: "good" | "quiet" | "bad";
  /** True while the person holds it. A paper that ran out is not held. */
  readonly held: boolean;
  /** The last day it is good for, when the person gave one. */
  readonly goodUntil?: string | undefined;
  /** True once the person has said anything about it, even if it ran out. */
  readonly said: boolean;
}

/** What is open to the person, and the papers those things ask for. */
export interface OpenModel {
  /** The doors behind the rows, for anything computed from them. */
  readonly doors: readonly OpenDoor[];
  /** "5 things are open to you. 2 are ready now." */
  readonly lead: string;
  readonly rows: readonly TableRow[];
  /** Wants nothing has been verified for, said plainly. */
  readonly nothingFor: string | null;
  readonly papers: readonly PaperRow[];
}
