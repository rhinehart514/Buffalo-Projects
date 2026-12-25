import { describe, expect, it } from "vitest";

import { missingFromPage, sellingPages, stampChecked } from "./sourceCheck";
import {
  pageSource,
  testAnswer,
  testFact,
  testPlace,
  toldSource,
} from "./testPlaces";

const place = testPlace({
  answers: [testAnswer()],
  facts: [
    testFact(),
    testFact({
      field: "cost",
      text: "$40 a table.",
      source: pageSource("Tables are $40.", "https://market.example/fees"),
    }),
    testFact({
      field: "how",
      text: "Fill out the form.",
      source: toldSource("Fill out the form on our site.", "2026-12-03"),
    }),
  ],
});

describe("re-reading the pages", () => {
  it("asks each page once for everything we quote from it, and never for what we were told", () => {
    expect(sellingPages(place)).toEqual([
      {
        url: "https://market.example/vendors",
        quotes: [
          "New vendors are welcome to apply.",
          "Everything sold here is handmade.",
        ],
        contacts: place.contacts,
      },
      {
        url: "https://market.example/fees",
        quotes: ["Tables are $40."],
        contacts: [],
      },
    ]);
  });

  it("finds words through markup and a phone however it's written", () => {
    const [page] = sellingPages(place);
    const html = `<p>New vendors are <b>welcome</b> to&nbsp;apply.</p>
      <p>Everything sold here is <em>handmade</em> .</p>
      <a href="tel:7165550100">716.555.0100</a>`;
    expect(missingFromPage(page!, html)).toEqual([]);
  });

  it("names the words and the phone a page no longer says", () => {
    const [page] = sellingPages(place);
    expect(
      missingFromPage(
        page!,
        "<p>New vendors are welcome to apply.</p><p>(716) 555-0199</p>",
      ),
    ).toEqual(["Everything sold here is handmade.", "(716) 555-0100"]);
  });

  it("stamps only what was read from a page that passed", () => {
    const stamped = stampChecked(
      place,
      new Set(["https://market.example/vendors"]),
      "2027-01-02",
    );
    expect(stamped.contacts[0]?.checkedAt).toBe("2027-01-02");
    expect(stamped.answers[0]?.source).toHaveProperty(
      "checkedAt",
      "2027-01-02",
    );
    expect(stamped.facts[1]).toEqual(place.facts[1]);
    expect(stamped.facts[2]).toEqual(place.facts[2]);
  });
});
