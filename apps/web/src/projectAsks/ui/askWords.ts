import type { ProjectAsk } from "../contracts";

import { addDays, calendarDay } from "@/time/buffaloDate";

/** "open" is live: said in the accent ink, the way the brand says live or new. */
export type AskTone = "open" | "good" | "quiet" | "bad";

const DAY_WORDS = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** A calendar day ("2026-12-04") as "Dec 4", without the clock moving it. */
export function dayWords(day: string): string {
  return DAY_WORDS.format(new Date(`${day}T00:00:00Z`));
}

/** Where an ask stands for its owner, as one word and the tone it is said in. */
export function askState(
  ask: ProjectAsk,
  now: Date,
): { word: string; tone: AskTone } {
  const ended = ask.expiresOn < calendarDay(now);
  if (ask.lifecycle === "resolved") {
    return { word: "Resolved", tone: "good" };
  }
  if (ask.publication === "withdrawn") {
    return { word: "Withdrawn", tone: "quiet" };
  }
  if (ask.publication === "published") {
    return ended
      ? { word: `Expired ${dayWords(ask.expiresOn)}`, tone: "quiet" }
      : { word: `Open until ${dayWords(ask.expiresOn)}`, tone: "open" };
  }
  return ended
    ? { word: "Draft, past its day", tone: "bad" }
    : { word: "Draft, only you see it", tone: "quiet" };
}

/** Where a published ask stands for a visitor, in the owner's same words. */
export function publicAskState(ask: {
  status: "open" | "resolved" | "expired";
  expiresOn: string;
}): { word: string; tone: AskTone } {
  if (ask.status === "resolved") {
    return { word: "Resolved", tone: "good" };
  }
  return ask.status === "expired"
    ? { word: `Expired ${dayWords(ask.expiresOn)}`, tone: "quiet" }
    : { word: `Open until ${dayWords(ask.expiresOn)}`, tone: "open" };
}

/** The days an ask can stay open for, from today; none is past 90. */
export function expiryChoices(
  now: Date,
): readonly { label: string; day: string }[] {
  const today = calendarDay(now);
  return [
    { label: "1 week", day: addDays(today, 7) },
    { label: "2 weeks", day: addDays(today, 14) },
    { label: "30 days", day: addDays(today, 30) },
    { label: "90 days", day: addDays(today, 90) },
  ];
}

/** What the owner types: the words, as text. */
export interface AskDraft {
  readonly kind: ProjectAsk["kind"];
  readonly title: string;
  readonly text: string;
  readonly reach: string;
  readonly expiresOn: string;
}

export function draftOf(ask: ProjectAsk): AskDraft {
  return {
    kind: ask.kind,
    title: ask.title,
    text: ask.text,
    reach: ask.reach ?? "",
    expiresOn: ask.expiresOn,
  };
}

/** What is missing before the words can be saved, in our words; null when none. */
export function missingFrom(draft: AskDraft): string | null {
  if (!draft.title.trim()) {
    return draft.kind === "need"
      ? "Say what you need, in a line."
      : "Say what you offer, in a line.";
  }
  if (!draft.text.trim()) {
    return "Say a little more, so someone knows what a yes would mean.";
  }
  return null;
}
