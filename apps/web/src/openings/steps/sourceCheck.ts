import type { z } from "zod";

import type { openingContactSchema } from "../contracts";

import type { pageSourceSchema } from "./contracts";

import { missingFromPage } from "@/selling/sourceCheck";

export type PageSource = z.infer<typeof pageSourceSchema>;
type Contact = z.infer<typeof openingContactSchema>;

interface Said {
  source: PageSource;
}

/** Everything a step or a class says about itself, each part with its quote. */
const PARTS = ["what", "when", "who", "cost", "wait"] as const;

/** A step, a class, or one step coming after another, which is a quote alone. */
type Quoting = Partial<Record<(typeof PARTS)[number], Said | null> & Said>;

/** Everything one listing quotes. */
export const quotedIn = (item: Quoting): PageSource[] =>
  [...PARTS.map((part) => item[part]?.source), item.source].filter(
    (source) => source !== undefined,
  );

/** The oldest day any of its words was last found on its page. */
export const oldestCheck = (item: Quoting): string | null =>
  quotedIn(item)
    .map(({ checkedAt }) => checkedAt)
    .sort()[0] ?? null;

/** Which of these quotes a page no longer says. */
export const missingQuotes = (
  sources: readonly PageSource[],
  html: string,
): string[] =>
  missingFromPage(
    { url: "", quotes: sources.map(({ quote }) => quote), contacts: [] },
    html,
  );

/** Which contacts none of these pages still gives. */
export const missingContacts = (
  contacts: readonly Contact[],
  pages: readonly string[],
): string[] =>
  contacts.flatMap((contact) =>
    pages.some(
      (html) =>
        !missingFromPage(
          {
            url: "",
            quotes: [],
            contacts: [
              // Its page and day are the listing's own; only the value is looked for.
              { ...contact, url: "https://page.example", checkedAt: "" },
            ],
          },
          html,
        ).length,
    )
      ? []
      : contact.value,
  );

/** The same listing with `today` on every quote whose page passed. */
export function stampSources<Item extends Quoting>(
  item: Item,
  passed: ReadonlySet<string>,
  today: string,
): Item {
  const stamped = globalThis.structuredClone(item);
  for (const source of quotedIn(stamped)) {
    if (passed.has(source.url)) {
      source.checkedAt = today;
    }
  }
  return stamped;
}

/** A PDF read as text: nothing installed here can take its words out. */
export const isPdf = (text: string): boolean =>
  text.trimStart().startsWith("%PDF-");
