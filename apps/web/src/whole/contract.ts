import type { Opening } from "./model/projectKinds";
import type { BuffaloRows, FundingRow } from "./rows";

/**
 * The whole product in one file. Everything else reads from here.
 *
 * A person has a Thing (what they are trying to do, in their own words).
 * Cards are everything that can move it. A card is always somebody's turn.
 * The person puts cards OUT into the world; something comes BACK; what came back changes what is NEXT.
 * A new capability is a new Kind (one entry in kinds.ts) or a new Reader. It never needs a new screen, tab or verb.
 */
export type ISODate = string; // "2026-12-26"

/** What sort of thing a card points at. Open on purpose: "job", "event", "program", "place", "rule", "own", "claude", and whatever comes next. */
export type KindId = string;

/** A fact is always something a source said, or something the person said. Nothing else may be shown as true. */
export type Source =
  | { by: "page"; url: string; says?: string; checked: ISODate; name: string }
  | { by: "you" }
  | { by: "claude" };

/** Whose move it is. */
export type Turn = "you" | "claude" | "them" | "closed";

export type Card = {
  id: string; // `${kind}:${recordId}`, stable across days
  kind: KindId;
  title: string;
  org?: string;
  /** One plain sentence: why this, why now. Built only from sourced facts, dates and what the person said. Under 90 characters. */
  why: string;
  /** Why it is this one's turn: "Closes in 16 days", "Takes 4 to 6 weeks, so it goes first". Set by day(). */
  now?: string;
  source: Source;
  /** The one date that matters, and the words the source used. */
  when?: {
    date?: ISODate;
    words: string;
    is: "closes" | "happens" | "opens" | "takes" | "any";
  };
  /** Cards that have to be done first. */
  after?: string[];
  /** What the main button does. `words` is a draft the person can change; it is never sent for them. */
  ready?: {
    does: "open" | "send" | "do" | "claude";
    label: string;
    url?: string;
    to?: string;
    words?: string;
  };
  /** How long a reply usually takes, only when a source said so. Otherwise we ask after 5 days. */
  replyDays?: number;
  /** Big figure to show: "$31/h", "$100K", "Jan 11". */
  big?: string;
  unit?: string;
  mark?: string;
  photo?: { src: string; credit: string };
  town?: string;
  /** Days it takes, when a source said so: it decides what goes first. */
  lead?: number;
  /** Further dates on the same record (a second deadline, an opening day). */
  also?: NonNullable<Card["when"]>[];
  /** Dot in the sky: index into the public data, when the card is a public record. */
  dot?: { t: "j" | "e" | "f" | "p" | "x"; i: number };
};

/** Append-only. The current state of a Thing is always worked out from this list, so new kinds of entry can be added without converting anyone's data. */
export type Entry =
  | { at: string; do: "out"; card: string; how?: string } // sent, applied, asked, signed up
  | {
      at: string;
      do: "back";
      card: string;
      got: "yes" | "no" | "quiet" | "note" | "money" | "claude";
      words?: string;
      cents?: number;
    }
  | { at: string; do: "did"; card?: string; words: string } // a move of their own
  | { at: string; do: "keep" | "unkeep" | "skip"; card: string }
  | { at: string; do: "undo"; card?: string; of?: string } // `of` is the `at` of the one entry it takes back
  | { at: string; do: "stage"; to: number } // they say they reached it
  | { at: string; do: "answer"; q: string; a: string } // something about them that changes what fits
  | { at: string; do: "rest"; until: ISODate }
  | { at: string; do: "saw"; until: ISODate } // what they have already been shown
  | { at: string; do: string }; // later

export type Track = "make" | "sell" | "work" | "idea";
export type Thing = {
  id: string;
  title: string;
  said: string;
  track: Track;
  born: string;
  /** Facts about them that change what fits: pay floor, years, licences, town, what they make. */
  you: You;
  /** Card ids chosen for them, best first. Everything else is worked out. */
  picks: string[];
  /** Cards that exist only for this person ("Borrow a trailer"), or that Claude made. */
  own: Card[];
  log: Entry[];
};
export type You = {
  min?: number;
  degree?: boolean;
  years?: number;
  lic?: string[];
  type?: string;
  night?: boolean;
  town?: string;
  words?: string[];
  makes?: string[];
  topics?: string[];
};

/** What the You screen shows, worked out fresh each time. Pure: (data, thing, now) in, this out. */
export type Day = {
  /** Things to open one at a time: real news since they were last here. Empty is fine and common. */
  back: News[];
  /** The one move. `null` when resting or when nothing honest is left to suggest. */
  next: Card | null;
  /** Others they can swap to, best first. */
  others: Card[];
  /** With somebody else right now. */
  out: {
    card: Card;
    since: ISODate;
    days: number;
    due: ISODate;
    ask: boolean;
    /** somebody they handed it to */ to?: To;
  }[];
  /** Real dated things further off, soonest first, up to a year. This is "a lot is coming". */
  ahead: { card: Card; date: ISODate }[];
  /** 0 to 4, and what each of the five is called on this track. */
  stage: {
    at: number;
    names: string[];
    next: string;
    parts: number[]; /* five fractions 0..1, how full each rocket part is */
  };
  /** Everything that happened, newest first. */
  past: { at: string; words: string; card?: Card; good?: boolean }[];
  resting?: ISODate;
  /** What each card opens up once it is done: the cards that wait on it. */
  opens: Record<string, Card[]>;
  /** New fitting records beyond the three in `back`. */
  more?: number;
  counts: { did: number; out: number; back: number };
};
export type News =
  | { id: string; is: "ask"; card: Card; words: string } // "Heard back from X?" The person answers.
  | { id: string; is: "new"; card: Card; words: string } // a new fitting record since last time
  | { id: string; is: "soon"; card: Card; words: string } // a kept thing is about to close or happen
  | { id: string; is: "gone"; card: Card; words: string } // a kept thing has passed or was taken down
  | { id: string; is: "claude"; card: Card; words: string }; // Claude finished something

/** One entry per kind. Adding one is the whole job of adding a capability. */
export type Kind = {
  id: KindId;
  one: string;
  many: string;
  color: [number, number, number]; // its dots, 0..1
  /** How it is drawn when you look at all of them. "grid" works for anything. */
  shape: "pay" | "days" | "money" | "places" | "grid";
  size: (d: Data) => number;
  card: (d: Data, id: string) => Card | null;
  /** Ids that fit this Thing, best first. */
  fit: (d: Data, t: Thing, now: ISODate) => string[];
  /** Search and filters for the Buffalo screen. */
  ids: (d: Data) => string[];
  text: (d: Data, id: string) => string;
  filters: {
    label: string;
    is: (d: Data, id: string, now: ISODate) => boolean;
  }[];
  /** What "out" and "back" mean here: "Applied", "Did they reply?" */
  says: { out: string; ask: string; yes: string; no: string };
  /** All optional. True when somebody else has to answer after the person acts. Assumed true when left out. */
  waits?: (c: Card) => boolean;
  /** Who answers, as a person would say it. Its org when left out. */
  from?: (c: Card) => string;
  /** True when this record is the very thing they asked for, so it can be the first move. */
  first?: (d: Data, t: Thing, id: string) => boolean;
  /** False when these are not openings (official steps), so they stay out of "things open in Buffalo". */
  open?: boolean;
  /** What else the source says, shown when a card is opened. */
  facts?: (
    d: Data,
    id: string,
  ) => { label: string; text?: string; quote?: string }[];
  /** When a record was first seen, so it can be news. */
  seen?: (d: Data, id: string) => ISODate | undefined;
  /** Where this kind sits among equals, per track: lower comes first. 3 if unsaid. */
  weight?: Partial<Record<Track, number>>;
  /** The same, once they are already out in the world (stage 2 and up). */
  later?: Partial<Record<Track, number>>;
  /** The stage a card of this kind proves by being put out, or by a yes. */
  reach?: {
    out?: Partial<Record<Track, number>>;
    yes?: Partial<Record<Track, number>>;
  };
  /** The same card said as something to do, for whoever is handed it. Its title when left out. */
  todo?: (c: Card) => string;
  /** A plain draft with no AI, with [blanks] for what is unknown. */
  draft?: (d: Data, t: Thing, card: Card) => string;
};

/** site/data.json plus site/rules.json, prepared. Field order for jobs/events is in model/data.ts. */
export interface Data extends BuffaloRows {
  funding: Program[];
  rules: Rule[];
  /** Hand-checked openings for a kind of project (model/openings.json). */
  openings: readonly Opening[];
  /** Each kind's record ids, and where each sits in its list. */
  ix: Record<RecordKind, { ids: string[]; at: Map<string, number> }>;
  /** Each job's title, lower case, to match words against. */
  lower: string[];
  towns: string[];
}
export type RecordKind = "job" | "event" | "program" | "place" | "rule";
/** A funding row with the most it gives, read from its own words. */
export type Program = FundingRow & { amount: number; short: string };

/** Something the law, a school or an office needs before the next step. Every word in `quote` is on the page at `url`. */
export type Rule = {
  id: string;
  title: string;
  org: string;
  /** our plain sentence */ say: string;
  quote: string;
  url: string;
  checked: ISODate;
  cost?: string;
  takes?: string;
  takesDays?: number;
  opens?: ISODate;
  closes?: ISODate;
  /** one day only: gone once it has passed */ happens?: ISODate;
  after?: string[];
  /** who needs it: any of these words in what they said, or these tracks */
  forWords: string[];
  tracks: Track[];
  notWords?: string[];
  /** not for someone who already has this: "trained", "has:cna" */ notTopics?: string[];
  order: number;
  ready: { label: string; url?: string; to?: string };
};

/** Who has a card, when it is not the person. */
export type To = { id: string; name: string; is: "person" | "agent" };
/** Everything about the person that is not about one Thing. All optional, so an old copy still opens. */
export type Me = {
  name?: string;
  email?: string;
  tell?: Record<string, boolean>;
};
export type Person = {
  id: string;
  name: string;
  /** what they can see */ sees: "handed" | "all";
};
export type Agent = {
  id: string;
  name: string;
  since: ISODate;
  /** what it does without being asked: ids in JOBS */ jobs: string[];
  paused?: boolean;
};
/** Something a builder or an organization needs, put up by them. Everyone in Buffalo sees it. */
export type Need = {
  id: string;
  title: string;
  by: string;
  org?: string;
  at: ISODate;
  closes?: ISODate;
  thing?: string;
};
/** A Thing's own page. Nothing shows until `up`. */
export type Page = {
  up: boolean;
  stage: boolean;
  said: boolean;
  proof: boolean;
  need: string;
};

/** What an agent's call carries: each search word by its name. */
export type CallArgs = Record<
  string,
  string | number | boolean | readonly string[] | undefined
>;

export type Unit = "hour" | "year";
/** One set of filters for every page. A person drags them, an agent passes them, and both land on the same list. */
export type Fil = {
  /** only what your own answers cover */ mine?: boolean;
  q?: string;
  town?: string;
  unit?: Unit;
  lo?: number;
  hi?: number;
  nodeg?: boolean;
  fresh?: boolean;
  topic?: string;
  from?: string;
  to?: string;
  need?: number;
  kind?: string;
  makes?: string;
  taking?: boolean;
  /** the shift they want */ shift?: string;
  /** shifts they can’t do */ no?: string[];
  /** full-time or part-time */ job?: string;
};
