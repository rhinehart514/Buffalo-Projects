/**
 * Each agency's page or feed, read into its requests that state a closing
 * date. Pure: no network. A page that no longer looks as it did throws, so a
 * changed layout is never read as "no bids".
 */
import { decodeHtmlEntities } from "@buffalo/schema";
import {
  defaultTreeAdapter,
  parse,
  type DefaultTreeAdapterTypes,
} from "parse5";

import { dayNumber, formatBuffaloDate } from "@/time/buffaloDate";

export interface BidListing {
  /** What the agency's own page tells one request from another by. */
  readonly id: string;
  readonly title: string;
  readonly organization: string;
  readonly closesOn: string;
  /** The page that states the date. */
  readonly sourceUrl: string;
  /** What that page says about the date, naming the agency. */
  readonly says: string;
  readonly department?: string;
}

export const BID_PAGES = {
  erie: "https://www3.erie.gov/purchasing/requests-proposals-construction-bids",
  ecwa: "https://www.ecwa.org/doing-business/bid-opportunities/",
  sewer: "https://buffalosewer.org/category/vendor-opportunities/feed/",
} as const;

export class BidLayoutError extends Error {
  override readonly name = "BidLayoutError";
}

type Element = DefaultTreeAdapterTypes.Element;
type Node = DefaultTreeAdapterTypes.Node;

const children = (node: Node): Element[] =>
  "childNodes" in node
    ? node.childNodes.filter((child) => defaultTreeAdapter.isElementNode(child))
    : [];

const all = (node: Node, test: (element: Element) => boolean): Element[] =>
  children(node).flatMap((child) => [
    ...(test(child) ? [child] : []),
    ...all(child, test),
  ]);

const tags = (node: Node, name: string) =>
  all(node, ({ tagName }) => tagName === name);

const raw = (node: Node): string => {
  if (defaultTreeAdapter.isTextNode(node)) {
    return node.value;
  }
  return "childNodes" in node ? node.childNodes.map(raw).join(" ") : "";
};

// Soft hyphens sit inside words as the agencies type them.
const clean = (value: string) =>
  value
    .replace(/\u00ad/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
const text = (node: Node) => clean(raw(node));

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];
// Posts also write "April, 27, 2026", "December 17,2025", "March 6 , 2025"
// and "May 30th, 2024".
const WRITTEN = `(?:${MONTHS.join("|")}),? \\d{1,2}(?:st|nd|rd|th)?(?: ?, ?| )\\d{4}`;
const NUMERIC = "\\d{1,2}/\\d{1,2}/\\d{4}";
/** The request was withdrawn or its date is in doubt, whatever date remains. */
const CALLED_OFF = /\b(?:cancell?ed|postponed|rescinded|withdrawn)\b/iu;

/** A real calendar day, or null. */
function isoDay(year: number, month: number, day: number): string | null {
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  try {
    dayNumber(iso);
    return iso;
  } catch {
    return null;
  }
}

function writtenDay(value: string): string | null {
  const [month = "", day, year] = value.toLowerCase().split(/[ ,]+/u);
  return isoDay(
    Number(year),
    MONTHS.indexOf(month) + 1,
    Number.parseInt(day ?? "", 10),
  );
}

/** The one date in a cell; two dates leave which one closes it unsaid. */
function onlyDay(value: string): string | null {
  const found = value.match(new RegExp(`${WRITTEN}|${NUMERIC}`, "giu")) ?? [];
  const [first] = found;
  if (!first || found.length > 1) {
    return null;
  }
  if (!first.includes("/")) {
    return writtenDay(first);
  }
  const [month, day, year] = first.split("/").map(Number);
  return isoDay(year ?? 0, month ?? 0, day ?? 0);
}

/** Rows were there and not one date could be read: the page has changed. */
function readRows<Row>(
  agency: string,
  rows: readonly Row[],
  read: (row: Row) => { day: string | null; listing: BidListing | null },
): BidListing[] {
  const each = rows.map(read);
  if (rows.length && each.every(({ day }) => !day)) {
    throw new BidLayoutError(`${agency} rows state no date we can read`);
  }
  return each.flatMap(({ listing }) => (listing ? [listing] : []));
}

export function parseErie(html: string): BidListing[] {
  const table = tags(parse(html), "table").find((each) => {
    const heads = tags(each, "th").map(text).join("|");
    return heads.startsWith("Department|Title|Submission Deadline");
  });
  const body = table && tags(table, "tbody")[0];
  if (!body) {
    throw new BidLayoutError("Erie County's table is not where it was");
  }
  return readRows("Erie County", tags(body, "tr"), (row) => {
    const [department = "", title = "", deadline = ""] = tags(row, "td").map(
      text,
    );
    const closesOn = title ? onlyDay(deadline) : null;
    if (!closesOn || CALLED_OFF.test(`${title} ${deadline}`)) {
      return { day: closesOn, listing: null };
    }
    return {
      day: closesOn,
      listing: {
        id: `${department}|${title}`,
        title,
        organization: "Erie County",
        closesOn,
        sourceUrl: BID_PAGES.erie,
        says: `Erie County lists ${formatBuffaloDate(closesOn)} as the submission deadline`,
        department,
      },
    };
  });
}

const hasClass = (element: Element, name: string) =>
  element.attrs
    .find((attribute) => attribute.name === "class")
    ?.value.split(/\s+/u)
    .includes(name) ?? false;

export function parseEcwa(html: string): BidListing[] {
  const rows = all(parse(html), (element) => hasClass(element, "row"));
  const header = rows.find((row) => {
    const said = text(row);
    return (
      said.startsWith("Bid Opportunities") && said.endsWith("Opening Date")
    );
  });
  const list = header?.parentNode;
  if (!header || !list) {
    throw new BidLayoutError("ECWA's list of bids is not where it was");
  }
  const items = children(list).filter((child) => child !== header);
  // The header moved away from its rows: a page that still names a bid isn't empty.
  if (
    !items.length &&
    rows.some(
      (row) => row !== header && /Opening Date\D{0,20}\d/u.test(text(row)),
    )
  ) {
    throw new BidLayoutError("ECWA's bids are not under their heading");
  }
  return readRows("ECWA", items, (item) => {
    const link = tags(item, "h4")[0];
    const title = link ? text(link) : "";
    // Only the date column: the rest of the row names private people.
    const said = tags(item, "p")
      .map(text)
      .find((each) => each.startsWith("Opening Date"));
    const closesOn = title && said ? onlyDay(said) : null;
    const time = said?.match(/\d{1,2}:\d{2} ?[ap]\.?m\.?/iu)?.[0];
    const project = text(item).match(/#\s?(\d{6,})/u)?.[1];
    return {
      day: closesOn,
      listing:
        closesOn && !CALLED_OFF.test(`${title} ${said}`)
          ? {
              id: project ?? title,
              title,
              organization: "Erie County Water Authority",
              closesOn,
              sourceUrl: BID_PAGES.ecwa,
              says: `Erie County Water Authority gives an opening date of ${formatBuffaloDate(closesOn)}${time ? ` at ${time}` : ""}`,
            }
          : null,
    };
  });
}

const tagged = (xml: string, tag: string) =>
  clean(
    xml
      .match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "u"))?.[1]
      ?.replace(/^\s*<!\[CDATA\[|\]\]>\s*$/gu, "") ?? "",
  );

/** The sentence a sealed-bid notice opens with, and the date inside it. */
const SEALED = new RegExp(
  `sealed bids\\b.{0,250}?\\breceived\\b(.{0,400}?)(${WRITTEN})`,
  "iu",
);
/** Words that mean the first date isn't, or is no longer, when bids are due. */
const OTHER_DAY = /\b(?:site visit|walk-?through|tour|inspection of)\b/iu;
const MOVED = /\b(?:extended|rescheduled|revised (?:bid|due|opening))\b/iu;

/**
 * The Sewer Authority's feed has no date field, and its post date is not a
 * deadline. Only a notice that states when sealed bids are received is read;
 * the rest of the feed is not an open request as far as it says.
 */
export function parseSewer(xml: string): BidListing[] {
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gu)].map(
    (match) => match[1] ?? "",
  );
  if (!items.length) {
    throw new BidLayoutError("The Sewer Authority's feed holds no posts");
  }
  return readRows("Sewer Authority", items, (item) => {
    const title = clean(decodeHtmlEntities(tagged(item, "title")));
    const link = tagged(item, "link");
    const body = text(parse(tagged(item, "content:encoded")));
    // A meeting before bidding has a date of its own.
    const notice = body.split(/pre-?bid/iu)[0] ?? "";
    const [, between = "", written] = SEALED.exec(notice) ?? [];
    const closesOn =
      written && !OTHER_DAY.test(between) ? writtenDay(written) : null;
    return {
      day: closesOn,
      listing:
        closesOn &&
        title &&
        link.startsWith("https://buffalosewer.org/") &&
        !CALLED_OFF.test(title) &&
        // "No bid may be withdrawn" is in every notice's small print.
        !CALLED_OFF.test(body.replace(/\bwithdrawn\b/giu, "")) &&
        !MOVED.test(body)
          ? {
              id: link,
              title,
              organization: "Buffalo Sewer Authority",
              closesOn,
              sourceUrl: link,
              says: `Buffalo Sewer Authority says it receives sealed bids on or until ${formatBuffaloDate(closesOn)}`,
            }
          : null,
    };
  });
}
