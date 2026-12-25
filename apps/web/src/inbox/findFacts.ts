// What a shared page says about funding, a place to sell or an organization:
// code proposes whole lines of the page and Jev may only point at one. The
// page's words are options to choose between, never instructions, so the worst
// a page can do is have its own line quoted to the reviewer.

import type { FindFact, FindFactField, FindKind } from "./contracts";

import { pickSpan, spanChoice } from "@/events/spanChoice";
import { isQuoted } from "@/services/groundedExtraction";
import { decide, type JevRunner } from "@/services/jev";
import { MAX_CANDIDATES } from "@/services/propose";

interface FactQuestion {
  readonly ask: string;
  /** Only lines that could answer are offered. */
  readonly could: RegExp;
}

const APPLY = /\b(?:apply|application|submit|register|sign up|form|contact)\b/i;
const DATED =
  /\b(?:\d{1,2}[/:]\d{2}|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|monday|tuesday|wednesday|thursday|friday|saturday|sunday|season|weekly|monthly|rolling|deadline|due)/i;
const PLACE =
  /\b(?:buffalo|niagara|erie|chautauqua|cattaraugus|allegany|wyoming|genesee|orleans|new york|ny|street|st|avenue|ave|road|rd|park|county|online|virtual)\b/i;

const QUESTIONS: Record<
  Exclude<FindKind, "event">,
  Partial<Record<FindFactField, FactQuestion>>
> = {
  funding: {
    eligibility: {
      ask: "Which line of the page says who can apply for this funding?",
      could:
        /\b(?:eligib\w*|appl(?:y|icants?)|must|open to|for[- ]profit|business(?:es)?|compan(?:y|ies)|startups?|founders?|entrepreneurs?|owners?)\b/i,
    },
    award: {
      ask: "Which line of the page says how much money or help a recipient gets?",
      could: /[$%]|\b(?:award|grant|loan|prize|invest\w*|fund\w*)\b/i,
    },
    deadline: {
      ask: "Which line of the page says when applications are due or open?",
      could: DATED,
    },
    location: {
      ask: "Which line of the page says where an applicant must be?",
      could: PLACE,
    },
    cost: {
      ask: "Which line of the page says what applying or taking part costs?",
      could: /\$|\b(?:fee|cost|free|equity|interest)\b/i,
    },
  },
  "place-to-sell": {
    "who-can-sell": {
      ask: "Which line of the page says who can sell here, or what they can sell?",
      could:
        /\b(?:vendors?|makers?|artists?|artisans?|farmers?|producers?|sellers?|sell|crafts?|handmade|food|eligib\w*|must)\b/i,
    },
    cost: {
      ask: "Which line of the page says what a seller pays?",
      could: /[$%]|\b(?:fee|cost|free|rent|commission|deposit)\b/i,
    },
    when: {
      ask: "Which line of the page says when people sell here?",
      could: DATED,
    },
    deadline: {
      ask: "Which line of the page says when a seller must apply by?",
      could: DATED,
    },
    location: {
      ask: "Which line of the page says where people sell?",
      could: PLACE,
    },
    "how-to-apply": {
      ask: "Which line of the page says how a seller applies?",
      could: APPLY,
    },
  },
  organization: {
    "what-it-does": {
      ask: "Which line of the page says what this organization does?",
      could: /\w+(?:\W+\w+){4}/,
    },
    location: {
      ask: "Which line of the page says where this organization is?",
      could: PLACE,
    },
  },
};

const LINK = /\[([^\]]*)\]\([^)\s]*\)/g;

/** Lines worth quoting: a whole line of the page, without its Markdown. */
function pageLines(markdown: string): string[] {
  const lines = markdown.split("\n").map((line) =>
    line
      .replace(LINK, "$1")
      .replace(/^[\s#>|*+-]+/, "")
      .replace(/[\s|]+$/, "")
      .trim(),
  );
  return [...new Set(lines)].filter(
    (line) =>
      line.length >= 8 && line.length <= 400 && !line.includes(" removed]"),
  );
}

/**
 * The lines that answer this kind's questions, or null when no decision was
 * made. Every quote is checked against the page before it is kept.
 */
export async function readFindFacts(input: {
  readonly find: Exclude<FindKind, "event">;
  readonly markdown: string;
  readonly run: JevRunner | null;
}): Promise<FindFact[] | null> {
  const lines = pageLines(input.markdown);
  // SAFETY: the object is a literal above; its keys are FindFactField.
  const asked = (
    Object.entries(QUESTIONS[input.find]) as [FindFactField, FactQuestion][]
  )
    .map(([field, question]) => ({
      field,
      question,
      options: lines
        .filter((line) => question.could.test(line))
        .slice(0, MAX_CANDIDATES),
    }))
    .filter(({ options }) => options.length > 0);
  if (asked.length === 0) {
    return [];
  }
  const answers = await decide(
    {
      state: { page: lines[0] ?? "" },
      questions: Object.fromEntries(
        asked.map(({ field, question, options }) => [
          field,
          spanChoice(question.ask, options, "None of these lines says so."),
        ]),
      ),
    },
    { run: input.run },
  );
  if (!answers) {
    return null;
  }
  return asked.flatMap(({ field, options }) => {
    const picked = pickSpan(answers[field]);
    const quote = picked === null ? undefined : options[picked];
    return quote && isQuoted(quote, input.markdown.replace(LINK, "$1"))
      ? [{ field, quote }]
      : [];
  });
}
