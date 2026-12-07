import type { FundingProgram } from "./contracts";

const ENTITIES = new Map<string, string>([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["nbsp", " "],
  ["ndash", "-"],
  ["mdash", "-"],
  ["rsquo", "'"],
  ["lsquo", "'"],
  ["rdquo", '"'],
  ["ldquo", '"'],
  ["hellip", "..."],
]);

/**
 * A page's readable text, flattened so a quote matches however the page
 * wraps, entity-encodes or curls it: no tags, scripts or styles, one space
 * between words, straight quotes and dashes, lower case.
 */
export function pageText(html: string): string {
  return comparable(
    html
      .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/giu, " ")
      .replace(/<!--[\s\S]*?-->/gu, " ")
      .replace(/<[^>]+>/gu, " ")
      .replace(/&#(\d+);/gu, (_, code: string) =>
        String.fromCodePoint(Number(code)),
      )
      .replace(/&#x([0-9a-f]+);/giu, (_, code: string) =>
        String.fromCodePoint(Number.parseInt(code, 16)),
      )
      .replace(
        /&([a-z]+);/giu,
        (match, name: string) => ENTITIES.get(name.toLowerCase()) ?? match,
      ),
  );
}

/** The same flattening for a quote, so both sides compare alike. */
export function comparable(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[‘’‚′]/gu, "'")
    .replace(/[“”„″]/gu, '"')
    .replace(/[‐-―−]/gu, "-")
    .replace(/…/gu, "...")
    .replace(/\s+/gu, " ")
    .trim()
    .toLowerCase();
}

export interface FundingSourceResult {
  readonly id: string;
  readonly missing: readonly string[];
  readonly closed: boolean;
}

/** Which of a program's quotes its fetched page no longer says. */
export function checkFundingQuotes(
  program: FundingProgram,
  html: string,
  today: string,
): FundingSourceResult {
  const text = pageText(html);
  return {
    id: program.id,
    missing: program.facts
      .map((fact) => fact.quote)
      .filter((quote) => !text.includes(comparable(quote))),
    closed: program.status === "deadline" && (program.deadline ?? "") < today,
  };
}
