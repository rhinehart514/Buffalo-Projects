/**
 * What each signed-in profile surface is given to draw. These are view models:
 * every string is already the words to show, and every series is already
 * counted. A surface never reads storage, so the same component renders a
 * fixture, an emulator account or production.
 */

import type { Figure } from "@/components/composition/Figures";
import type { Rung } from "@/components/composition/Reach";
import type { Track } from "@/components/composition/Tracks";
import type { OpenDoor } from "@/doors/open";
import type { MoveKind } from "@/exchanges/contracts";
import type { PaperKind } from "@/papers/contracts";
import type { WantKind } from "@/wants/contracts";

/** Whose move a project is waiting on. Decides the plate, never a status dot. */
export type Turn = "yours" | "agent" | "someone" | "nobody";

export interface PendingQuestion {
  readonly id: string;
  readonly question: string;
  /** Project, how long it has waited, and who asked. */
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
    /** Someone asked the person something: a yes opens a place to answer. */
    | { readonly kind: "reply"; readonly exchangeId: string };
}

export interface SideNote {
  readonly label: string;
  readonly statement: string;
  /** An amount of money this is about, already formatted. */
  readonly figure?: string | undefined;
  /** A link out, in the words to show. */
  readonly action?: { readonly label: string; readonly href: string };
  readonly detail?: string;
}

/** One Record Statement, already in the words and weight to draw. */
export interface StatementLine {
  readonly id: string;
  readonly says: string;
  /** "GitHub · checked today". */
  readonly behind: string;
  /** 1 when just checked, toward 0.4 as it fades. */
  readonly weight: number;
  readonly holds: boolean;
}

/** Everything said about one project, in reading order. */
export interface StatementGroup {
  readonly about: string;
  readonly lines: readonly StatementLine[];
}

/** One row of a table on Home: what it is, a quiet line, a figure, one way in. */
export interface TableRow {
  readonly id: string;
  readonly lead: string;
  readonly detail?: string | undefined;
  /** What is missing, in the words to show. */
  readonly note?: string | undefined;
  readonly figure?: string | undefined;
  readonly action?: { readonly label: string; readonly href: string };
}

/** What is open to the person, and the papers those things ask for. */
export interface OpenModel {
  /** The doors behind the rows, for anything drawn from them. */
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
  /** "Taking on clients. Looking for a job." or nothing said yet. */
  readonly line: string;
  /** True when nothing was ever said, or it was said long enough ago to fade. */
  readonly ask: boolean;
  /** Why it is asking: never said, or said a while ago. */
  readonly prompt: string;
}

export interface HomeWallModel {
  readonly name: string;
  readonly wants: WantsModel;
  readonly open: OpenModel;
  /** The numbers that sum Home up. */
  readonly figures: readonly Figure[];
  /** How large a contract each buyer can award without a bid. */
  readonly reach: readonly Rung[];
  /** Everything between the person and anyone else, on one calendar. */
  readonly calendar: {
    readonly tracks: readonly Track[];
    readonly todayIndex: number;
    readonly marks: readonly string[];
  };
  /** What is waiting on someone else, most recent first. */
  readonly waiting: readonly SideNote[];
  /** False until the builder brings their projects in. */
  readonly connected: boolean;
  readonly groundLine: string;
  readonly questions: readonly PendingQuestion[];
  readonly night?: SideNote;
  /** Work an agent holds right now. */
  readonly withAgent?: SideNote;
  readonly pickUp?: SideNote;
  /** What the Record can stand behind today, strongest project first. */
  readonly staysTrue: {
    readonly statement: string;
    readonly groups: readonly StatementGroup[];
    /** Projects left out of `groups`, with where to see them. */
    readonly more?:
      | { readonly label: string; readonly href: string }
      | undefined;
  };
  /** Commits per day, oldest first, across the projects on show. */
  readonly series: readonly number[];
  readonly perSquare: number;
  /** How many trailing days draw as this week. */
  readonly latestDays: number;
  readonly marks: readonly string[];
}

export interface ProjectGoal {
  readonly figure: string;
  readonly says: string;
  /** Squares filled out of `squares`; may be fractional. */
  readonly filled: number;
  readonly squares: number;
}

export interface NextMove {
  readonly id: string;
  readonly title: string;
  readonly why: string;
  /** Who has it, or nothing if it can be handed to an agent. */
  readonly takenBy?: string;
}

export interface WorkspaceProject {
  readonly id: string;
  readonly name: string;
  readonly turn: Turn;
  readonly turnWord: string;
  readonly line: string;
  readonly commits: number;
  /** Commits per day for the last four weeks, oldest first. */
  readonly fourWeeks: readonly number[];
  readonly goal?: ProjectGoal;
  readonly nextMoves: readonly NextMove[];
}

export interface ProjectsModel {
  readonly projects: readonly WorkspaceProject[];
  readonly weekLabels: readonly string[];
}

export type SourceVisibility = "slice" | "only-you" | "room" | "missing";

export interface RecordSource {
  readonly id: string;
  readonly name: string;
  readonly says: string;
  readonly amount: string;
  readonly visibility: SourceVisibility;
  readonly visibilityWord: string;
}

export interface RecordModel {
  readonly statement: string;
  readonly sources: readonly RecordSource[];
  readonly closedNote: string;
}

export type FitVerdict = "draft-ready" | "answers-needed" | "skip";

export interface Fit {
  readonly id: string;
  readonly employer: string;
  readonly role: string;
  readonly pay: string;
  readonly posted: string;
  readonly asked: number;
  readonly inRecord: number;
  readonly verdict: FitVerdict;
  readonly verdictWord: string;
  readonly note: string;
}

export interface FitsModel {
  readonly fits: readonly Fit[];
  readonly coverage: string;
}

export interface SliceClaim {
  readonly asked: string;
  readonly evidence: string;
  /** Words for the link, and where the evidence can be opened. */
  readonly source: string;
  readonly href: string;
}

export interface SliceModel {
  readonly reader: string;
  readonly role: string;
  readonly person: string;
  readonly headline: string;
  readonly claims: readonly SliceClaim[];
  readonly missing: string;
  readonly closes: string;
  readonly fourWeeks: readonly number[];
  readonly chartSays: string;
}
