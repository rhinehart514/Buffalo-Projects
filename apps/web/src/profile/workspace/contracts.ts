/**
 * What the signed-in profile surfaces are given to draw. These are view
 * models: every string is already the words to show. A surface never reads
 * storage, so the same component renders a fixture, an emulator account or
 * production.
 */

import type { OpenDoor } from "@/doors/open";
import type { MoveKind } from "@/exchanges/contracts";
import type { PaperKind } from "@/papers/contracts";
import type { WantKind } from "@/wants/contracts";

/** One thing a person is asked to decide or answer. */
export interface PendingQuestion {
  readonly id: string;
  readonly question: string;
  /** Who it is with and what it is about. */
  readonly context: string;
  readonly yes: string;
  readonly no: string;
  /** What a yes does. Without one, a yes is only recorded on this screen. */
  readonly onYes?:
    | {
        readonly kind: "handoff";
        readonly repo: string;
        readonly problem: string;
      }
    | {
        readonly kind: "move";
        readonly exchangeId: string;
        readonly did: MoveKind;
      }
    | { readonly kind: "seen"; readonly exchangeId: string }
    /** Someone asked the person something: a yes sends what they wrote back. */
    | { readonly kind: "reply"; readonly exchangeId: string };
}

/** Something waiting on someone else, in the words to show. */
export interface SideNote {
  readonly label: string;
  readonly statement: string;
  /** An amount of money this is about, already formatted. */
  readonly figure?: string | undefined;
  readonly detail?: string;
}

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

/** What is open to the person, and the papers those things ask for. */
export interface OpenModel {
  /** The doors behind the rows, for anything computed from them. */
  readonly doors: readonly OpenDoor[];
  /** "5 things are open to you. 2 are ready now." */
  readonly lead: string;
  readonly rows: readonly TableRow[];
  /** Wants nothing has been verified for, said plainly. */
  readonly nothingFor: string | null;
  readonly papers: readonly {
    readonly kind: PaperKind;
    readonly name: string;
    readonly what: string;
    readonly held: boolean;
  }[];
}

/** What the person is after, in the words to show, and whether to ask again. */
export interface WantsModel {
  readonly chosen: readonly WantKind[];
  readonly line: string;
  readonly ask: boolean;
  readonly prompt: string;
}
