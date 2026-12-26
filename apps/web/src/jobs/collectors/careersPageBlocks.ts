// An employer's careers page as lines, and the lines that could be a job's
// title. Pure code, no model. Everything here is an exact quote of the page:
// a title is a slice of one line, pay and location are lines the page wrote.

import { JSDOM } from "jsdom";

export type LineKind = "heading" | "toggle" | "item" | "cell" | "text";

export interface PageLink {
  href: string;
  text: string;
}

export interface PageLine {
  text: string;
  kind: LineKind;
  /** 1-6 for a heading, else 0. */
  level: number;
  bold: boolean;
  /** Every word of the line is struck through: the page's way of closing it. */
  struck: boolean;
  links: PageLink[];
  /** Where the line sits in the page's markup, e.g. "ul.jobs>li>a.title". */
  place: string;
}

// jsdom parses every <style> block and crashes on some real ones
// ("border: inherit"), so styles and scripts are cut before parsing.
const UNPARSED = /<(style|script)\b[\s\S]*?<\/\1\s*>/giu;
const DROPPED =
  "noscript, svg, iframe, nav, footer, select, input, textarea, template, [role='navigation'], [role='contentinfo'], ul[class*='menu'], ol[class*='breadcrumb'], ul[class*='breadcrumb']";
// A page builder's "hide on desktop, tablet and phone": no visitor sees it. A
// closed accordion is only display:none, so inline styles say nothing.
const HIDDEN_EVERYWHERE =
  ".stk--hide-desktop.stk--hide-tablet.stk--hide-mobile, .elementor-hidden-desktop.elementor-hidden-tablet.elementor-hidden-mobile";
const BLOCK =
  /^(address|article|aside|blockquote|body|button|caption|dd|details|dialog|div|dl|dt|figcaption|figure|form|h[1-6]|header|hr|li|main|ol|p|pre|section|summary|table|tbody|td|tfoot|th|thead|tr|ul)$/u;
const INVISIBLE = /[\u00ad\u200b-\u200f\u2060\ufeff]/gu;

export function squash(text: string): string {
  return text.replace(INVISIBLE, "").replace(/\s+/gu, " ").trim();
}

function kindOf(element: Element): { kind: LineKind; level: number } | null {
  const tag = element.localName;
  if (/^h[1-6]$/u.test(tag)) {
    return { kind: "heading", level: Number(tag[1]) };
  }
  if (tag === "summary" || tag === "button" || tag === "dt") {
    return { kind: "toggle", level: 0 };
  }
  if (/accordion[\w-]*title|toggle[\w-]*title/iu.test(element.className)) {
    return { kind: "toggle", level: 0 };
  }
  if (tag === "li") {
    return { kind: "item", level: 0 };
  }
  if (tag === "td" || tag === "th") {
    return { kind: "cell", level: 0 };
  }
  return null;
}

interface Context {
  kind: LineKind;
  level: number;
  bold: boolean;
  struck: boolean;
  link: PageLink | null;
  path: string[];
}

/** The innermost elements around a line that say what kind of line it is. */
const PLACE_DEPTH = 4;

/** An element by its tag and classes, numbers blanked so siblings match. */
function markOf(element: Element): string {
  const classes = [...element.classList]
    .map((name) => name.replace(/\d+/gu, "#"))
    .filter((name) => !/^(?:active|open|first|last|odd|even|#)$/u.test(name));
  return [element.localName, ...classes.slice(0, 3)].join(".");
}

export interface CareersPage {
  lines: PageLine[];
  title: string;
}

/** The page's readable lines in document order, links made absolute. */
export function pageLines(html: string, pageUrl: string): CareersPage {
  const { document } = new JSDOM(html.replace(UNPARSED, " "), {
    url: pageUrl,
  }).window;
  for (const node of document.querySelectorAll(
    `${DROPPED}, ${HIDDEN_EVERYWHERE}`,
  )) {
    node.remove();
  }
  const lines: PageLine[] = [];
  let parts: { text: string; context: Context }[] = [];
  const flush = () => {
    const text = squash(parts.map((part) => part.text).join(""));
    const inked = parts.filter((part) => squash(part.text) !== "");
    const first = inked[0];
    if (text && first) {
      const links = new Map<PageLink, PageLink>();
      for (const part of inked) {
        if (part.context.link) {
          links.set(part.context.link, part.context.link);
        }
      }
      lines.push({
        text,
        kind: first.context.kind,
        level: first.context.level,
        bold: inked.every((part) => part.context.bold),
        struck: inked.every((part) => part.context.struck),
        links: [...links.values()],
        place: first.context.path.join(">"),
      });
    }
    parts = [];
  };
  const walk = (node: Node, context: Context) => {
    if (node.nodeType === 3) {
      parts.push({ text: node.textContent ?? "", context });
      return;
    }
    if (node.nodeType !== 1) {
      return;
    }
    const element = node as Element;
    const tag = element.localName;
    if (tag === "br") {
      flush();
      return;
    }
    const block = BLOCK.test(tag);
    if (block) {
      flush();
    }
    const own = kindOf(element);
    const href = tag === "a" ? (element as HTMLAnchorElement).href : "";
    const next: Context = {
      kind: own?.kind ?? context.kind,
      level: own?.level ?? context.level,
      bold: context.bold || tag === "b" || tag === "strong",
      struck:
        context.struck || tag === "s" || tag === "del" || tag === "strike",
      link: href
        ? { href, text: squash(element.textContent ?? "") }
        : context.link,
      path: [...context.path, markOf(element)].slice(-PLACE_DEPTH),
    };
    for (const child of element.childNodes) {
      walk(child, next);
    }
    if (block) {
      flush();
    }
  };
  walk(document.body, {
    kind: "text",
    level: 0,
    bold: false,
    struck: false,
    link: null,
    path: [],
  });
  flush();
  return { lines, title: squash(document.title) };
}

export interface TitleCandidate {
  /** Index of the line in `CareersPage.lines`. */
  line: number;
  /** An exact slice of that line. */
  title: string;
}

const LABEL =
  /^(?:(?:job title|position title|position|title|now hiring|hiring|opening)\s*[:\-–—]\s*|[•·▪●*»›\-–—]\s*)+/iu;

// Lines that head, steer or close a careers page, and resume pools that are
// not an opening. A general application is never a job.
const NOT_A_TITLE = [
  /^(?:careers?|employment|jobs?|benefits?|home|about(?: us)?|contact(?: us)?|apply(?: (?:now|today|here|online))?|learn more|read more|view(?: \w+){0,3}|click here.*|download.*|submit.*|email.*|date posted|job openings?|open positions?|current (?:job )?(?:openings?|opportunities|positions?)|positions? available|available positions?|(?:our )?team|join (?:us|our team)|how to apply|equal (?:employment )?opportunity.*|(?:career|job|employment) opportunities|office|location|department|description|requirements?|qualifications?|responsibilities|education|experience|overview|summary|schedule|skills.*|privacy.*)\s*:?$/iu,
  /\b(?:general|open|speculative) (?:application|resume|submission|position)\b/iu,
  /\b(?:future|talent) (?:openings?|opportunit|consideration|pool|community|network)/iu,
  /\b(?:do(?:n'|no|esn')t see|send (?:us )?(?:your|a) (?:resume|cv))\b/iu,
  /\bvolunteer/iu,
  /\bfilled\b|\bclosed\b|no longer accepting/iu,
];

const CONTACT = /@|https?:|www\.|\(\d{3}\)|\d{3}[-.]\d{3}[-.]\d{4}|\$\s?\d/iu;
const DATE =
  /^(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,2},? \d{4}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})$/iu;
const SMALL_WORDS =
  /^(?:a|an|and|at|for|from|in|of|on|or|per|the|to|with|&|-|–|—|\/|\|)$/iu;

/** "Line Cook", not "Apply basic math skills". */
function titleCased(text: string): boolean {
  const words = text
    .split(" ")
    .filter((word) => !SMALL_WORDS.test(word) && /\p{L}/u.test(word));
  const capped = words.filter((word) => /^[("'“]?[\p{Lu}\d]/u.test(word));
  return words.length > 0 && capped.length / words.length >= 0.75;
}

function titleOf(line: PageLine): string | null {
  const title = line.text.replace(LABEL, "").replace(/\s*[:|]$/u, "");
  const words = title.split(" ").length;
  const marked =
    line.kind === "heading" ||
    line.kind === "toggle" ||
    line.bold ||
    line.links.some((link) => link.text.includes(title));
  if (
    line.struck ||
    title.length < 3 ||
    title.length > 110 ||
    words > (marked ? 14 : 8) ||
    !/\p{L}{2}/u.test(title) ||
    /[.!?;]$/u.test(title.replace(/\b(?:Jr|Sr|Inc)\.$/u, "")) ||
    CONTACT.test(title) ||
    DATE.test(title) ||
    NOT_A_TITLE.some((pattern) => pattern.test(title)) ||
    (!marked && !titleCased(title))
  ) {
    return null;
  }
  return title;
}

/** Every line short and shaped enough to be a job title. */
export function titleCandidates(lines: readonly PageLine[]): TitleCandidate[] {
  return lines.flatMap((line, index) => {
    const title = titleOf(line);
    return title === null ? [] : [{ line: index, title }];
  });
}

/** Where the page's own furniture starts, so no job's text runs into it. */
const END_OF_PAGE =
  /©|\bcopyright\b|all rights reserved|equal (?:opportunity|employment)|privacy policy|^bottom of page$/iu;

/** A posting's own page is about one job: everything under its title. */
export function textUnder(
  lines: readonly PageLine[],
  start: number,
): PageLine[] {
  const rest = lines.slice(start + 1, start + 300);
  const end = rest.findIndex((line) => END_OF_PAGE.test(line.text));
  return end < 0 ? rest : rest.slice(0, end);
}

const TERM =
  /\b(?:full[- ]?time|part[- ]?time|per[- ]diem|seasonal|temporary|internship)\b/iu;

/**
 * The words that say how the job is held: a short line under the title such as
 * "Full-Time (35 hrs)", never a sentence about who gets which benefit.
 */
export function statedTerms(title: string, lines: readonly PageLine[]): string {
  // The title says it at any length ("... Maintenance - Part Time").
  const stated = [
    TERM.test(title) ? title : "",
    ...lines
      .slice(0, 20)
      .map((line) => line.text)
      .filter((text) => text.length <= 40 && TERM.test(text)),
  ].filter(Boolean);
  const joined = stated.join(" ");
  // Either is offered ("Full or Part-Time"), so neither is the job's type.
  return /part[- ]?time/iu.test(joined) && /\bfull\b/iu.test(joined)
    ? ""
    : joined;
}

const STANDING_CALL =
  /\balways (?:looking|accepting|hiring|seeking|taking|interested)\b|\b(?:continual|continuous|ongoing|rolling) basis\b|\bon file for future\b/iu;

/**
 * Titles listed under "we're always looking for ...": the line that introduces
 * them says there may be no opening at all.
 */
export function withoutStandingCalls(
  lines: readonly PageLine[],
  candidates: readonly TitleCandidate[],
): TitleCandidate[] {
  const titled = new Set(candidates.map((candidate) => candidate.line));
  return candidates.filter(({ line }) => {
    let lead = line - 1;
    while (titled.has(lead) && !STANDING_CALL.test(lines[lead]!.text)) {
      lead -= 1;
    }
    const text = lines[lead]?.text ?? "";
    return text.length > 200 || !STANDING_CALL.test(text);
  });
}

/**
 * The lines that belong to one picked title: up to the next picked title, or a
 * heading at or above its own level.
 */
export function bodyOf(
  lines: readonly PageLine[],
  start: number,
  starts: ReadonlySet<number>,
): PageLine[] {
  const level = lines[start]?.level ?? 0;
  const body: PageLine[] = [];
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index]!;
    if (
      starts.has(index) ||
      body.length >= 150 ||
      END_OF_PAGE.test(line.text) ||
      (level > 0 && line.level > 0 && line.level <= level) ||
      (level === 0 && line.level > 0 && line.level <= 2)
    ) {
      break;
    }
    body.push(line);
  }
  return body;
}

const PAY_LABEL =
  /\b(?:pay|salary|wage|compensation|hourly rate|rate of pay|starting)\b|(?:\/|\bper |\ban )\s?(?:hour|hr|year|yr|week|annum)\b|\bannually\b|^from \$/iu;
const NOT_PAY =
  /bonus|sign[- ]?on|reimburs|allowance|premium|differential|tuition|401|deductible|referral|stipend/iu;

/** The one line on which the page states this job's pay, or null. */
export function statedPay(lines: readonly PageLine[]): string | null {
  const stated = lines.filter(
    ({ text }) =>
      text.length <= 200 &&
      /\$\s?\d/u.test(text) &&
      PAY_LABEL.test(text) &&
      !NOT_PAY.test(text),
  );
  const amounts = new Set(
    stated.map(({ text }) =>
      (text.match(/\$\s?[\d,.]*\d|\b\d[\d,]*\.\d\d\b/gu) ?? [])
        .map((amount) => Number(amount.replace(/[$,\s]/gu, "")))
        .join("-"),
    ),
  );
  // Two different amounts for one title: the page doesn't say which is pay.
  return amounts.size === 1 ? paySentence(stated[0]!.text) : null;
}

/** The sentence of a long line that states the pay, not the ones about duties. */
function paySentence(line: string): string {
  return (
    line
      .split(/(?<=[.!?])\s+(?=[A-Z$])/u)
      .find((part) => /\$\s?\d/u.test(part) && PAY_LABEL.test(part)) ?? line
  );
}

const STATES =
  "Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming|Ontario";
const PLACE_IN_TITLE = new RegExp(
  String.raw`(?:\s[-–—|]\s*|\(\s*)((?:[A-Z][\w.' ]+, )?(?:${STATES}|[A-Z][\w.' ]+, [A-Z]{2}))\s*\)?$`,
  "u",
);
const PLACE = /,\s*(?:[A-Z]{2}\b|New York)|\b\d{5}\b/u;
const LOCATION_LABEL =
  /^(?:(?:job|work|office|primary) )?locations?\b\s*:?\s*(.*)$/iu;

/** A place the page states for this job: a labeled line, or the title itself. */
export function statedLocation(
  title: string,
  lines: readonly PageLine[],
): string | null {
  for (const [index, line] of lines.entries()) {
    const label = LOCATION_LABEL.exec(line.text);
    if (!label) {
      continue;
    }
    const value = label[1] || (lines[index + 1]?.text ?? "");
    if (value.length <= 120 && PLACE.test(value)) {
      return value;
    }
  }
  return PLACE_IN_TITLE.exec(title)?.[1] ?? null;
}

const CLOSED_LINE =
  /^\W*(?:this )?(?:position |job )?(?:has been |is )?(?:filled|closed)\W*$|no longer (?:accepting applications|available)|position has been filled/iu;

export function statedClosed(lines: readonly PageLine[]): boolean {
  return lines
    .slice(0, 8)
    .some(({ text }) => text.length <= 120 && CLOSED_LINE.test(text));
}
