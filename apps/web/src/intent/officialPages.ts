/** Two lists read from other people's own pages: what an office asks for, and money, rooms and buyers open to makers. Each entry keeps its page and the day it was read. */
import OPENINGS_READ from "./openings.json";
import STEPS_READ from "./rules.json";

/** A permit, licence, filing or course, as the office's own page has it. */
export interface Step {
  readonly id: string;
  readonly title: string;
  readonly org: string;
  readonly say: string;
  readonly quote: string;
  readonly url: string;
  readonly checked: string;
  readonly cost?: string;
  readonly closes?: string;
  readonly happens?: string;
  readonly forWords: readonly string[];
  readonly notWords?: readonly string[];
  readonly order: number;
}
export interface Opening {
  id: string;
  kinds: string[];
  k: "money" | "room" | "buyer" | "tool";
  title: string;
  org: string;
  place: string;
  big: string | null;
  why: string;
  asks: { them: string; part: string | null; quote?: string }[];
  needs: string[];
  due: string | null;
  when: {
    date: string;
    /** empty when the page gives no time */ start: string | null;
    end: string | null;
    place: string;
  } | null;
  link: string;
  src: string;
  checked: string;
  words: string | null;
  /** who it is limited to, when the page limits it in a way a part can’t answer */ only?:
    | string
    | null;
  /** words that say this one is about the same thing */ about?: string;
}
// SAFETY: openings.test.ts reads every entry of both files against these shapes.
export const OPENINGS = OPENINGS_READ as Opening[];
// SAFETY: as above.
export const STEPS = STEPS_READ as readonly Step[];
