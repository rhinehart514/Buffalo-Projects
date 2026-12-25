import type { SellingContact, SellingPlace } from "./contracts";

import { comparable, pageText } from "@/funding/sourceCheck";

export interface SellingPageCheck {
  readonly url: string;
  /** Words copied from this page, as the catalog quotes them. */
  readonly quotes: readonly string[];
  readonly contacts: readonly SellingContact[];
}

/** Every page a place is quoted from, with what should still be on it. */
export function sellingPages(place: SellingPlace): SellingPageCheck[] {
  const pages = new Map<
    string,
    { quotes: string[]; contacts: SellingContact[] }
  >();
  const at = (url: string) => {
    const page = pages.get(url) ?? { quotes: [], contacts: [] };
    pages.set(url, page);
    return page;
  };
  for (const { source } of [...place.answers, ...place.facts]) {
    if (source.kind === "page") {
      at(source.url).quotes.push(source.quote);
    }
  }
  for (const contact of place.contacts) {
    at(contact.url).contacts.push(contact);
  }
  return [...pages].map(([url, page]) => ({ url, ...page }));
}

/** Raw HTML with numbered entities read: some pages spell an address in them. */
function spelledOut(html: string): string {
  return html
    .replace(/&nbsp;/giu, " ")
    .replace(/&#(x[0-9a-f]{1,6}|\d{1,7});/giu, (match, code: string) => {
      const point = Number(code.replace(/^x/iu, "0x"));
      return point <= 0x10ffff ? String.fromCodePoint(point) : match;
    });
}

function saysContact(contact: SellingContact, html: string): boolean {
  const spelled = spelledOut(html);
  if (contact.kind === "email") {
    return spelled.toLowerCase().includes(contact.value.toLowerCase());
  }
  const parts = contact.value.match(/\d+/gu) ?? [];
  return new RegExp(`(?<!\\d)${parts.join("[^\\d<>]{0,3}")}(?!\\d)`, "u").test(
    spelled,
  );
}

/** Bold ending before a comma leaves a space there that nobody reading sees. */
function closedUp(text: string): string {
  return text.replace(/ (?=[.,;:!?])/gu, "");
}

/** Which of a page's quotes and contacts it no longer says. */
export function missingFromPage(
  page: SellingPageCheck,
  html: string,
): string[] {
  const text = closedUp(pageText(html));
  return [
    ...page.quotes.filter(
      (quote) => !text.includes(closedUp(comparable(quote))),
    ),
    ...page.contacts
      .filter((contact) => !saysContact(contact, html))
      .map((contact) => contact.value),
  ];
}

/** The place with `today` stamped on everything read from the pages that passed. */
export function stampChecked(
  place: SellingPlace,
  passed: ReadonlySet<string>,
  today: string,
): SellingPlace {
  const stamp = <T extends { source: SellingPlace["facts"][number]["source"] }>(
    said: T,
  ): T =>
    said.source.kind === "page" && passed.has(said.source.url)
      ? { ...said, source: { ...said.source, checkedAt: today } }
      : said;
  return {
    ...place,
    contacts: place.contacts.map((contact) =>
      passed.has(contact.url) ? { ...contact, checkedAt: today } : contact,
    ),
    answers: place.answers.map(stamp),
    facts: place.facts.map(stamp),
  };
}
