import type { LinkView } from "../contracts";

/**
 * The words on the page the other side opens. Pure, so the same sentences are
 * tested once and drawn everywhere.
 */

const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

const day = (iso: string) => DAY.format(new Date(iso));

export function money(cents: number): string {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  });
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
  const terms = view.terms
    ? [
        view.terms.work,
        `${money(view.terms.amountCents)}, paid within ${view.terms.payWithinDays} days of delivery.`,
      ]
    : [];
  const waiting: Partial<Record<NonNullable<typeof latest>["did"], string>> = {
    received: `No answer from ${from} yet. Keep this link: the answer appears here.`,
    sent:
      view.kind === "agreement"
        ? "Sign to agree, or decline."
        : "Answer in your own words.",
    signed: `${from} will mark the work delivered here when it is done.`,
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
    now:
      view.can.length === 0 && latest && !waiting[latest.did]
        ? "Nothing more is needed here."
        : ((latest ? waiting[latest.did] : undefined) ?? ""),
  };
}
