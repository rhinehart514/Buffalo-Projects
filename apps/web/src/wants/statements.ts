import { WANT_WORDS, type Terms, type Wants } from "./contracts";

import type { Statement } from "@/record/statements";

/**
 * What a person's wants and terms put on their Record. Each is their own word,
 * dated when they last said it, so it fades until they say it again.
 */

const TERM_WORDS: readonly (readonly [keyof Terms, string])[] = [
  ["rate", "Rate"],
  ["availability", "Available"],
  ["location", "Works from"],
  ["notFor", "Doesn't take"],
];

export function wantsStatements(wants: Wants, about: string): Statement[] {
  const at = wants.saidAt === null ? null : Date.parse(wants.saidAt);
  if (at === null) {
    return [];
  }
  const said = (
    id: string,
    says: string,
    kind: "want" | "term",
  ): Statement => ({
    id: `wants#${id}`,
    about,
    says,
    source: "you",
    kind,
    standsBehind: "You",
    saidAt: at,
    checkedAt: at,
    holds: true,
  });
  return [
    ...wants.wants.map((want) => said(want, WANT_WORDS[want].says, "want")),
    ...TERM_WORDS.flatMap(([field, word]) => {
      const value = wants.terms[field];
      return value ? [said(field, `${word}: ${value}.`, "term")] : [];
    }),
  ];
}
