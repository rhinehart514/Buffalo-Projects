import type { LinkView } from "../contracts";
import { money } from "../core";

import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";

/**
 * The words on the page the other side opens. Pure, so the same sentences are
 * tested once and drawn everywhere.
 */

const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: BUFFALO_TIME_ZONE,
});

const day = (iso: string) => DAY.format(new Date(iso));

function sentenceList(words: readonly string[]): string {
  return words.length <= 1
    ? (words[0] ?? "")
    : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

function termLines(view: LinkView): string[] {
  const terms = view.terms;
  if (!terms) {
    return [];
  }
  const signed = view.moves.find((move) => move.did === "signed");
  return [
    ...(terms.services
      ? terms.services.map(
          (service) => `${service.what}: ${money(service.valueCents)}.`,
        )
      : [terms.work]),
    `${money(terms.amountCents)} in all${terms.rate ? `. ${terms.rate.replace(/\.$/, "")}` : ""}.`,
    terms.payBy
      ? `Paid by ${day(`${terms.payBy}T12:00:00Z`)}.`
      : `Paid within ${terms.payWithinDays} days of delivery.`,
    ...(terms.deliverBy
      ? [`${view.from} delivers by ${day(`${terms.deliverBy}T12:00:00Z`)}.`]
      : []),
    ...(terms.submitBy
      ? [
          `${view.from} sends the list of completed work by ${day(`${terms.submitBy}T12:00:00Z`)}.`,
        ]
      : []),
    ...(terms.workerAddress ? [`${view.from}: ${terms.workerAddress}`] : []),
    ...(signed?.address ? [`${view.to}: ${signed.address}`] : []),
  ];
}

export interface LinkWords {
  /** Who is asking whom. */
  readonly label: string;
  /** The terms of an agreement, one line each. */
  readonly terms: readonly string[];
  /** What has happened so far, oldest first, in sentences. */
  readonly history: readonly string[];
  /** What this reader can do now, or why there is nothing to do. */
  readonly now: string;
  /** For an agreement: what it states of the contents the state's law lists. */
  readonly contents: string | null;
}

export function linkWords(view: LinkView): LinkWords {
  const { from, to } = view;
  const latest = view.moves.at(-1);
  const history = view.moves.flatMap((move) => {
    const said = move.note ? `: ${move.note}` : ".";
    const who = move.by === "you" ? from : move.by === "them" ? to : null;
    const sentence: Partial<Record<typeof move.did, string>> = {
      answered: `${who} answered ${day(move.at)}${said}`,
      signed: `Signed ${day(move.at)}${move.note ? ` by ${move.note}` : ""}.`,
      delivered: `${from} marked it delivered ${day(move.at)}.`,
      paid: `Paid ${day(move.at)}.`,
      declined: `${who} said no ${day(move.at)}${said}`,
      withdrawn: `${from} withdrew this ${day(move.at)}.`,
      expired: `This closed ${day(move.at)} with no answer.`,
    };
    const text = sentence[move.did];
    return text ? [text] : [];
  });
  const terms = view.terms ? termLines(view) : [];
  const waiting: Partial<Record<NonNullable<typeof latest>["did"], string>> = {
    received: `No answer from ${from} yet. Keep this link: the answer appears here.`,
    sent:
      view.kind === "agreement"
        ? "Sign to agree, or decline."
        : "Answer in your own words.",
    signed:
      view.terms?.for === "goods"
        ? `${from} will mark it delivered here when it is handed over.`
        : `${from} will mark the work delivered here when it is done.`,
    delivered: view.payDue
      ? `Payment of ${money(view.terms?.amountCents ?? 0)} is due ${day(view.payDue)}.`
      : "Payment is due.",
  };
  return {
    label:
      view.kind === "agreement"
        ? `An agreement between ${from} and ${to}`
        : view.kind === "answer"
          ? `${to} asked ${from}`
          : `${from} is asking ${to}`,
    terms,
    history,
    contents: view.contents
      ? `New York’s law lists five things for a freelance contract. This one states ${view.contents.stated.length === 0 ? "none of them" : sentenceList(view.contents.stated)}${view.contents.missing.length > 0 ? `, and not ${sentenceList(view.contents.missing)}` : ""}.`
      : null,
    now:
      view.can.length === 0 && latest && !waiting[latest.did]
        ? "Nothing more is needed here."
        : ((latest ? waiting[latest.did] : undefined) ?? ""),
  };
}
