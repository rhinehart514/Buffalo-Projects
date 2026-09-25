// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PAGE BLOCKS
// Splits a page's Markdown into the blocks that could each describe one
// event: a heading with the content under it, or one list item or table row
// when a section lists several dated items. Pure code; no model.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import * as chrono from "chrono-node";

import { isDateOrTimeLine } from "./pageCandidates";

export interface PageBlock {
  /** The heading line's text, or null for a list item, row, or preamble. */
  heading: string | null;
  /** The block's Markdown, lines as they appear on the page. */
  text: string;
}

const HEADING = /^(#{1,6})\s+(.+?)\s*#*\s*$/;
const LIST_ITEM = /^(?:[*+-]|\d+\.)\s+/;
const TABLE_ROW = /^\|/;
const TABLE_RULE = /^\|?[\s:|-]+\|?$/;

interface Section {
  heading: string | null;
  lines: string[];
}

/** Dates in `text` that name a whole calendar day. */
function datedResults(text: string, reference: Date) {
  return chrono.strict
    .parse(text, reference)
    .filter((result) => result.start.isCertain("day"));
}

function sections(markdown: string, reference: Date): Section[] {
  const result: Section[] = [{ heading: null, lines: [] }];
  for (const line of markdown.split("\n")) {
    const heading = HEADING.exec(line);
    // A date styled as a heading ("#### Saturday, October 3") is content.
    if (!heading || isDateOrTimeLine(heading[2]!, reference)) {
      result.at(-1)!.lines.push(line);
      continue;
    }
    const previous = result.at(-1)!;
    // Card layouts put the date above the title: a lone date paragraph at
    // the end of one section belongs to the heading below it.
    // Squarespace splits it over short lines ("Sep", "25").
    let carryFrom = previous.lines.length;
    for (
      let from = previous.lines.length - 1, words = 0;
      from >= 0 && words < 3;
      from -= 1
    ) {
      const text = previous.lines[from]!.trim();
      if (text === "") {
        continue;
      }
      if (text.length > 60) {
        break;
      }
      words += 1;
      const joined = previous.lines
        .slice(from)
        .map((part) => part.trim())
        .filter(Boolean)
        .join(" ");
      if (isDateOrTimeLine(joined, reference)) {
        carryFrom = from;
      }
    }
    result.push({ heading: line, lines: previous.lines.splice(carryFrom) });
  }
  return result;
}

/** Top-level list items and table rows, each with its continuation lines. */
function items(lines: readonly string[]): { rest: string[]; items: string[] } {
  const rest: string[] = [];
  const found: string[][] = [];
  let current: string[] | null = null;
  for (const line of lines) {
    if (TABLE_ROW.test(line)) {
      current = null;
      if (!TABLE_RULE.test(line.trim())) {
        found.push([line]);
      }
    } else if (LIST_ITEM.test(line)) {
      current = [line];
      found.push(current);
    } else if (current && /^\s+\S/.test(line)) {
      current.push(line);
    } else {
      current = null;
      rest.push(line);
    }
  }
  return { rest, items: found.map((item) => item.join("\n")) };
}

function block(heading: string | null, lines: readonly string[]): PageBlock {
  const headingText = heading ? (HEADING.exec(heading)?.[2] ?? null) : null;
  const text = [heading, ...lines]
    .filter((line): line is string => line !== null)
    .join("\n")
    .trim();
  return { heading: headingText, text };
}

/**
 * Every block on the page that has content. A section whose list items or
 * table rows carry two or more dates of their own is split into one block
 * per item, because it is a list of events rather than one event's details.
 */
export function pageBlocks(markdown: string, reference: Date): PageBlock[] {
  const result: PageBlock[] = [];
  for (const section of sections(markdown, reference)) {
    const split = items(section.lines);
    const datedItems = split.items.filter(
      (item) => datedResults(item, reference).length > 0,
    );
    if (datedItems.length >= 2) {
      result.push(block(section.heading, split.rest));
      for (const item of split.items) {
        result.push(block(null, [item]));
      }
    } else {
      result.push(block(section.heading, section.lines));
    }
  }
  return result.filter((candidate) => candidate.text.length > 0);
}
