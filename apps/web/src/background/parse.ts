// Reads pasted resume text into the lines a person wrote and the roles those
// lines name. Deterministic and visible: nothing is inferred, every role is a
// slice of one of their own lines, and contact lines are never kept.

import type { Background, PastRole } from "./contracts";

const MONTH =
  "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";
const POINT = `(?:${MONTH}\\s+)?(?:\\d{1,2}/)?(?:19|20)\\d{2}`;
const SPAN = new RegExp(
  `(${POINT})\\s*(?:-|–|—|to|until)\\s*(${POINT}|present|current|now|today)`,
  "i",
);
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/;
const PHONE = /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/;
const STREET =
  /\b\d{1,6}\s+[A-Z][\w.]*(?:\s+[A-Z][\w.]*)*\s+(?:st|street|ave|avenue|rd|road|blvd|dr|drive|ln|lane|ct|pl|pkwy|way)\b\.?/i;
const LINK = /\b(?:linkedin\.com|https?:\/\/)\S*/i;
const PLACE = /\b([A-Z][a-z]+(?:\s[A-Z][a-z]+){0,2}),\s*(NY|New York|N\.Y\.)\b/;
const HEADING =
  /^(?:experience|work experience|professional experience|employment(?: history)?|education|skills|summary|profile|objective|certifications?|references|volunteer(?: experience)?|projects?|contact)\s*:?$/i;
const SPLITS = [" at ", " — ", " – ", " - ", " | ", " · ", ", "];

/** A line someone could reach the person by. Never kept. */
export function isContactLine(line: string): boolean {
  return (
    EMAIL.test(line) || PHONE.test(line) || STREET.test(line) || LINK.test(line)
  );
}

function clean(line: string): string {
  return line
    .replace(/^\s*(?:[-*•▪◦●]\s*|\d+[.)]\s+)/u, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** "Medical Billing Coordinator, Kaleida Health" → title and where. */
function titleAndAt(text: string): { title: string; at: string | null } {
  for (const split of SPLITS) {
    const index = text.indexOf(split);
    if (index > 1) {
      const title = text.slice(0, index).trim();
      const at = text.slice(index + split.length).trim();
      if (title && at) {
        return { title: title.slice(0, 160), at: at.slice(0, 160) };
      }
    }
  }
  return { title: text.slice(0, 160), at: null };
}

/** Strip the dates out of a line, and the separators they leave behind. */
function withoutSpan(line: string, span: string): string {
  return line
    .replace(span, "")
    .replace(/[\s,|·()–—-]+$/u, "")
    .replace(/^[\s,|·()–—-]+/u, "")
    .replace(/\(\s*\)/g, "")
    .trim();
}

export function parseBackground(text: string, now: Date): Background {
  const lines = text
    .split(/\r?\n/)
    .map(clean)
    .filter((line) => line.length > 1 && !isContactLine(line));
  const roles: PastRole[] = [];
  const listed: string[] = [];
  let place: string | null = null;
  let section = "";
  lines.forEach((line, index) => {
    place ??= PLACE.exec(line)?.[0] ?? null;
    if (HEADING.test(line)) {
      section = line.toLowerCase();
      return;
    }
    if (
      /^skills\b|^certifications?\b/.test(section) ||
      /^(?:skills|tools)\s*:/i.test(line)
    ) {
      listed.push(line.slice(0, 400));
    }
    const span = SPAN.exec(line);
    if (!span) {
      return;
    }
    const when = span[0].replace(/\s+/g, " ").slice(0, 60);
    let rest = withoutSpan(line, span[0]);
    // The dates sit on a line of their own, under or over the title.
    if (rest.length < 3) {
      const before = lines[index - 1];
      rest =
        before && !SPAN.test(before) && !HEADING.test(before) ? before : "";
    }
    if (rest.length < 3 || HEADING.test(rest)) {
      return;
    }
    roles.push({ ...titleAndAt(rest), when });
  });
  return {
    lines: lines
      .filter((line) => !HEADING.test(line))
      .slice(0, 200)
      .map((line) => line.slice(0, 400)),
    roles: roles.slice(0, 30),
    listed: listed.slice(0, 40),
    place,
    shown: false,
    saidAt: now.toISOString(),
  };
}
