/**
 * What a Call is given to a screen as: something in Buffalo a project or a
 * person could go to, with where it stands for this person. View shapes:
 * every string is already the words to show. Client-safe.
 */

import type { OpenDoor } from "@/doors/open";
import type { Tone } from "@/exchanges/betweenContract";
import type { PaperKind } from "@/papers/contracts";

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

/** Something a project fits: a role or a call, and how much of it is met. */
export interface FitRef {
  readonly id: string;
  readonly name: string;
  readonly from: string;
  /** Requirements the posting states that the person's work shows, of all it states. */
  readonly score: { readonly met: number; readonly of: number } | null;
  readonly href: string;
}

export interface CallRow {
  readonly id: string;
  /** A job matched to a project, an event coming up, or a public buying rule. */
  readonly kind: "job" | "event" | "rule";
  readonly name: string;
  readonly from: string;
  /** The project it was matched to, or nothing when it is about the person. */
  readonly withProject: string | null;
  readonly state: { readonly word: string; readonly tone: Tone };
  readonly score: FitRef["score"];
  /** The source's own small mark, served from our origin. */
  readonly mark: string | null;
  /** A role not yet noted as applied to: what to record when it is. */
  readonly apply?: { readonly role: string; readonly employer: string };
  /** An event: what to record when the person says they are going. */
  readonly bring?: { readonly event: string; readonly host: string };
  /**
   * An event the person said they are going to: the exchange that says so, and
   * the project they bring (nothing when they go on their own).
   */
  readonly going?: {
    readonly exchangeId: string;
    readonly projectId: string | null;
  };
  /** The event's own picture, on our site. */
  readonly image?: string | null;
  /** When the person noted they are going or applied: the exchange's instant. */
  readonly at?: string | undefined;
  /** The day an event happens (YYYY-MM-DD), as its calendar says. */
  readonly closes?: string | undefined;
  /** Where an event happens, as its calendar says. */
  readonly place?: string | null;
  readonly next: string;
  readonly meta?: string | undefined;
  readonly href: string;
  readonly external: boolean;
  /** For a door: what it says of itself, and the papers it asks for. */
  readonly door?: {
    readonly lead: { readonly word: string; readonly tone: "good" | "quiet" };
    readonly papers: readonly PaperRow[];
  };
}
