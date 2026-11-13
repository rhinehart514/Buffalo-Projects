// People: everyone an Exchange exists with, and everything between the two.
// Pure.

import type { PendingQuestion } from "./contracts";
import {
  ANYONE,
  ago,
  exchangeLine,
  person,
  unseenOf,
  weekly,
  type PanelLine,
  type PersonRef,
} from "./modelShared";

import { exchangeQuestion } from "@/exchanges/between";
import type { Exchange } from "@/exchanges/contracts";
import { turn } from "@/exchanges/core";

/** The id a person has on People, from the name they were sent things under. */
export function personId(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, "-");
}

export interface PersonModel extends PersonRef {
  /** Exchanges with news from them the person has not looked at yet. */
  readonly unseen: readonly string[];
  /** The projects this person has been sent. */
  readonly projects: readonly {
    readonly name: string;
    readonly picture: string | null;
  }[];
  readonly id: string;
  /** Where the tie comes from, in a few quiet words. */
  readonly sub: string;
  /** The project their question is about, which stays what it was asked about. */
  readonly askedAbout: string | null;
  /** Their question, when it is the person's to answer. */
  readonly question?: PendingQuestion | undefined;
  /** Everything between the two, newest first. */
  readonly lines: readonly PanelLine[];
  readonly opens: readonly number[];
  readonly opensTotal: number;
  readonly lastOpen: string | null;
}

/** Where the tie comes from: one project, or the newest and how many more. */
export function throughWords(names: readonly string[]): string {
  const [first] = names;
  return first === undefined
    ? "not about one project"
    : names.length === 1
      ? `through ${first}`
      : `through ${first} and ${names.length - 1} more`;
}

function personModel(
  ref: PersonRef,
  theirs: readonly Exchange[],
  projects: ReadonlyMap<string, string>,
  pictures: ReadonlyMap<string, string | null>,
  nowMs: number,
): PersonModel {
  const shares = theirs.filter((exchange) => exchange.kind === "share");
  const opens = shares.flatMap((share) => share.opens).sort();
  const asking = theirs.find(
    (exchange) =>
      exchange.kind === "answer" && turn(exchange, nowMs) === "yours",
  );
  const askedId = asking?.about?.projectId;
  const lastOpen = opens.at(-1) ?? null;
  const sent = [
    ...new Set(
      [...shares]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((share) => share.about?.projectId)
        .filter((id): id is string => Boolean(id)),
    ),
  ].flatMap((id) => {
    const name = projects.get(id);
    return name ? [{ name, picture: pictures.get(id) ?? null }] : [];
  });
  return {
    ...ref,
    projects: sent,
    id: personId(ref.name),
    unseen: unseenOf(theirs, nowMs),
    sub: throughWords(sent.map((project) => project.name)),
    askedAbout: askedId ? (projects.get(askedId) ?? null) : null,
    question: asking
      ? (exchangeQuestion(asking, nowMs) ?? undefined)
      : undefined,
    lines: [...theirs]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .filter((exchange) => exchange !== asking)
      .map((exchange) => exchangeLine(exchange, nowMs)),
    opens: weekly(shares, nowMs),
    opensTotal: opens.length,
    lastOpen: lastOpen ? ago(lastOpen, nowMs) : null,
  };
}

/** Everyone the person has something with: a question of theirs first, then most opens. */
export function composePeople(input: {
  readonly exchanges: readonly Exchange[];
  /** GitHub logins already known: the person's own and their committers'. */
  readonly logins: readonly string[];
  /** Each project's shown name, by its id. */
  readonly names: ReadonlyMap<string, string>;
  readonly pictures: ReadonlyMap<string, string | null>;
  readonly nowMs: number;
}): PersonModel[] {
  const byPerson = new Map<string, Exchange[]>();
  for (const exchange of input.exchanges) {
    if (exchange.with.name === ANYONE) {
      continue;
    }
    const key = exchange.with.name.trim().toLowerCase();
    byPerson.set(key, [...(byPerson.get(key) ?? []), exchange]);
  }
  return [...byPerson.values()]
    .map((theirs) => {
      const [first] = theirs;
      return first
        ? personModel(
            person(
              first.with.name,
              theirs.find((exchange) => exchange.with.github)?.with.github,
              input.logins,
            ),
            theirs,
            input.names,
            input.pictures,
            input.nowMs,
          )
        : null;
    })
    .filter((person): person is PersonModel => person !== null)
    .sort(
      (a, b) =>
        Number(Boolean(b.question)) - Number(Boolean(a.question)) ||
        b.opensTotal - a.opensTotal,
    );
}
