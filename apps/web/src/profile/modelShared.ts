// What the profile's screens share: a person as a face, one exchange as a
// line, and the short words for when. Pure.

import type { PendingQuestion, TableRow, Tone } from "./contracts";

import {
  agreementNote,
  exchangeQuestion,
  exchangeWaiting,
  paidQuestion,
} from "@/exchanges/between";
import type { Exchange } from "@/exchanges/contracts";
import { isClosed, turn } from "@/exchanges/core";

export const DAY_MS = 86_400_000;
export const WEEKS = 12;

/**
 * The word for a count: "open" for one, "opens" otherwise. With `count` it is
 * the whole phrase ("1 open", "3 opens").
 */
export function plural(
  count: number,
  one: string,
  many = `${one}s`,
  withCount = false,
): string {
  const word = count === 1 ? one : many;
  return withCount ? `${count} ${word}` : word;
}

export interface PanelLine extends TableRow {
  /** Where it stands, as the coloured word. */
  readonly state?: { readonly word: string; readonly tone: Tone } | undefined;
  readonly question?: PendingQuestion | undefined;
  /** An exchange the other side can still act on: a link to it can be copied. */
  readonly linkFor?: string | undefined;
  /** A project still out with this person: it can be taken back. */
  readonly takeBack?: string | undefined;
}

export interface PersonRef {
  readonly name: string;
  /** The first letters of their name, for a face when there is no photo. */
  readonly initials: string;
  /** Their GitHub picture, when their login is known. Never a stand-in. */
  readonly photo: string | null;
  /** True for the link anyone can open: nobody in particular. */
  readonly anyone?: true;
}

/** Who a project's general link is made out to. */
export const ANYONE = "Anyone with the link";

export const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

/** A GitHub login's own picture. The host is one the page already allows. */
export function githubPhoto(login: string): string {
  return `https://avatars.githubusercontent.com/${encodeURIComponent(login)}?s=112`;
}

export function person(
  name: string,
  github: string | undefined,
  logins: readonly string[] = [],
): PersonRef {
  const bare = name.trim().replace(/^@/, "").toLowerCase();
  // "@login" is a GitHub login as typed; a plain name is matched to one only
  // when it is already known as someone who commits.
  const login =
    github ??
    logins.find((item) => item.toLowerCase() === bare) ??
    (/^@[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(name.trim())
      ? name.trim().slice(1)
      : undefined);
  if (name === ANYONE) {
    return { name, initials: "", photo: null, anyone: true };
  }
  return {
    name,
    initials: initials(name.replace(/^@/, "")),
    photo: login ? githubPhoto(login) : null,
  };
}

/**
 * Up to two letters from a name: the first character of its first two words
 * that start with a letter or number. A parenthetical, an emoji or a bare
 * symbol never stands in for a word.
 */
export function initials(name: string): string {
  return name
    .replace(/\([^)]*\)?/gu, " ")
    .split(/\s+/)
    .filter((word) => /^[\p{L}\p{N}]/u.test(word))
    .slice(0, 2)
    .map((word) => Array.from(word)[0]?.toUpperCase() ?? "")
    .join("");
}

export function ago(iso: string, nowMs: number): string {
  const minutes = Math.max(0, Math.floor((nowMs - Date.parse(iso)) / 60_000));
  if (minutes < 60) {
    return minutes <= 1 ? "just now" : `${minutes} min ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} h ago`;
  }
  return DAY.format(new Date(iso));
}

/** Opens per week across some exchanges, oldest week first, this week last. */
export function weekly(
  exchanges: readonly Exchange[],
  nowMs: number,
): number[] {
  const weeks = Array<number>(WEEKS).fill(0);
  for (const exchange of exchanges) {
    for (const open of exchange.opens) {
      const back = Math.floor((nowMs - Date.parse(open)) / (7 * DAY_MS));
      if (back >= 0 && back < WEEKS) {
        weeks[WEEKS - 1 - back] = (weeks[WEEKS - 1 - back] ?? 0) + 1;
      }
    }
  }
  return weeks;
}

/** Exchanges whose only ask is that their news be seen. */
export function unseenOf(mine: readonly Exchange[], nowMs: number): string[] {
  return mine
    .filter(
      (exchange) =>
        turn(exchange, nowMs) === "yours" &&
        exchangeQuestion(exchange, nowMs)?.onYes?.kind === "seen",
    )
    .map((exchange) => exchange.id);
}

export function exchangeLine(exchange: Exchange, nowMs: number): PanelLine {
  const question = exchangeQuestion(exchange, nowMs);
  const latest = exchange.moves.at(-1);
  const whose = turn(exchange, nowMs);
  const waiting = whose === "theirs" ? exchangeWaiting(exchange, nowMs) : null;
  const answer =
    latest && latest.by === "them" && latest.note ? latest.note : undefined;
  const agreement =
    exchange.kind === "agreement" ? agreementNote(exchange, nowMs) : null;
  return {
    id: exchange.id,
    lead:
      exchange.kind === "share"
        ? `${exchange.subject}, sent to ${exchange.with.name}`
        : exchange.subject,
    state: agreement?.state,
    detail: agreement
      ? agreement.detail
      : waiting
        ? `${waiting.label}${waiting.detail ? ` · ${waiting.detail}` : ""}`
        : `${exchange.with.name} · ${
            isClosed(exchange)
              ? `${latest?.did ?? "closed"} ${latest ? DAY.format(new Date(latest.at)) : ""}`.trim()
              : exchange.kind === "share"
                ? `opened ${exchange.opens.length}×`
                : whose === "yours"
                  ? "yours to do"
                  : "open"
          }`,
    note: answer,
    question: question ?? paidQuestion(exchange, nowMs) ?? undefined,
    takeBack:
      exchange.kind === "share" && !isClosed(exchange)
        ? exchange.id
        : undefined,
    linkFor:
      !isClosed(exchange) &&
      whose === "theirs" &&
      exchange.kind !== "application"
        ? exchange.id
        : undefined,
  };
}

/**
 * The days worth drawing: from a few days before the first open to today,
 * never fewer than four weeks. Days before anyone opened it are all zero,
 * so cutting them changes no count.
 */
export function recentDays(days: readonly number[]): readonly number[] {
  const first = days.findIndex((count) => count > 0);
  const start =
    first === -1 ? days.length - 28 : Math.min(first - 3, days.length - 28);
  return days.slice(Math.max(0, start));
}
