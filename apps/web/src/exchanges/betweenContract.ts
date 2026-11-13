/**
 * What one Exchange asks of the person it belongs to, in the words to show.
 * Client-safe: the same shapes are drawn on a profile and sent in a notice.
 */

import type { MoveKind } from "./contracts";

/** How a state word is coloured. The word itself always says the state. */
export type Tone = "ink" | "good" | "yours" | "waiting" | "quiet" | "bad";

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
