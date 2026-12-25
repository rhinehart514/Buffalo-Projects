import {
  sellingPlaceSchema,
  type SellingAnswer,
  type SellingFact,
  type SellingPlace,
  type SellingSource,
} from "./contracts";

/** Made-up places for tests: nothing here is published. */
export const pageSource = (
  quote: string,
  url = "https://market.example/vendors",
): SellingSource => ({ kind: "page", quote, url, checkedAt: "2026-12-20" });

export const toldSource = (
  words: string,
  on: string,
): Extract<SellingSource, { kind: "told" }> => ({
  kind: "told",
  channel: "phone",
  on,
  words,
  role: "manager",
});

export const testAnswer = (
  over: Partial<SellingAnswer> = {},
): SellingAnswer => ({
  status: "taking",
  text: "New vendors can apply.",
  deadline: null,
  opensAt: null,
  season: null,
  source: pageSource("New vendors are welcome to apply."),
  ...over,
});

export const testFact = (over: Partial<SellingFact> = {}): SellingFact => ({
  field: "takes",
  text: "Handmade goods.",
  season: null,
  source: pageSource("Everything sold here is handmade."),
  ...over,
});

/** Read through the contract, so a test can't use a place we couldn't publish. */
export const testPlace = (over: Partial<SellingPlace> = {}): SellingPlace =>
  sellingPlaceSchema.parse({
    id: "maple-market",
    name: "Maple Market",
    kind: "market",
    towns: ["Buffalo"],
    makes: ["crafts"],
    summary: "A made-up market.",
    applyUrl: "https://market.example/vendors",
    contacts: [
      {
        kind: "phone",
        value: "(716) 555-0100",
        url: "https://market.example/vendors",
        checkedAt: "2026-12-20",
      },
    ],
    answers: [],
    facts: [testFact()],
    ...over,
  });
