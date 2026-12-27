import { describe, expect, it } from "vitest";

import {
  isPdf,
  missingContacts,
  missingQuotes,
  quotedIn,
  stampSources,
} from "./sourceCheck";

const source = (quote: string, url = "https://office.example/rule") => ({
  quote,
  url,
  checkedAt: "2026-12-20",
});
const rule = {
  id: "a-rule",
  what: { text: "Ask first.", source: source("You must ask us first.") },
  cost: null,
  wait: {
    days: 5,
    text: "5 days.",
    source: source("Allow five days.", "https://office.example/time"),
  },
};

describe("what a page still says", () => {
  it("finds every quote a listing or an ordering keeps", () => {
    expect(quotedIn(rule).map(({ quote }) => quote)).toEqual([
      "You must ask us first.",
      "Allow five days.",
    ]);
    expect(
      quotedIn({
        step: "b",
        after: "a",
        source: source("Do that before this."),
      }),
    ).toHaveLength(1);
  });

  it("names the quotes that are gone, however the page is marked up", () => {
    const html = "<p>You <b>must</b>\n ask us&nbsp;first<span>.</span></p>";
    expect(missingQuotes(quotedIn(rule), html)).toEqual(["Allow five days."]);
  });

  it("names a phone or email none of its pages gives", () => {
    const phone = { kind: "phone" as const, value: "(716) 555-0100" };
    const email = { kind: "email" as const, value: "desk@office.example" };
    expect(
      missingContacts([phone, email], ["<p>Hours</p>", "Call 716.555.0100"]),
    ).toEqual(["desk@office.example"]);
  });

  it("stamps only what was read from a page that passed", () => {
    const stamped = stampSources(
      rule,
      new Set(["https://office.example/time"]),
      "2026-12-26",
    );
    expect(stamped.what).toEqual(rule.what);
    expect(stamped.wait).toEqual({
      ...rule.wait,
      source: { ...rule.wait.source, checkedAt: "2026-12-26" },
    });
    expect(stamped.cost).toBeNull();
  });

  it("knows a PDF, which someone has to open", () => {
    expect(isPdf("%PDF-1.7\n…")).toBe(true);
    expect(isPdf("<!doctype html>")).toBe(false);
  });
});
