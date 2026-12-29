import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { BidLayoutError, parseEcwa, parseErie, parseSewer } from "./parse";

const page = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");

const erie = page("erie.html");
const ecwa = page("ecwa.html");
const sewer = page("sewer.xml");

describe("Erie County's table", () => {
  it("reads each request with its stated deadline", () => {
    const listings = parseErie(erie);
    expect(listings.map(({ closesOn }) => closesOn)).toEqual([
      "2026-12-31",
      "2026-12-31",
      "2027-01-15",
      "2027-01-27",
    ]);
    expect(listings[1]).toMatchObject({
      title: "ACCESSIBLE DIGITAL KIOSK FOR PUBLIC USE AT HISTORIC BUILDING",
      department: "PARKS, RECREATION & FORESTRY",
      organization: "Erie County",
      says: "Erie County lists December 31, 2026 as the submission deadline",
    });
  });

  it("leaves out a row that states no date, or two, or is called off", () => {
    const changed = erie
      .replace("Thursday, December 31, 2026", "To be announced")
      .replace(
        "Friday, January 15, 2027",
        "January 15, 2027 or January 22, 2027",
      )
      .replace("Wednesday, January 27, 2027", "CANCELLED January 27, 2027");
    expect(parseErie(changed).map(({ closesOn }) => closesOn)).toEqual([
      "2026-12-31",
    ]);
  });

  it("is empty only when the table is there with no rows", () => {
    expect(
      parseErie(erie.replace(/<tbody>[\s\S]*<\/tbody>/u, "<tbody></tbody>")),
    ).toEqual([]);
  });

  it("fails when the page has changed", () => {
    for (const changed of [
      "<html><body>Moved</body></html>",
      erie.replace("Submission Deadline", "Posted"),
      erie.replaceAll(/(?:December|January) \d+, \d{4}/gu, "soon"),
    ]) {
      expect(() => parseErie(changed)).toThrow(BidLayoutError);
    }
  });
});

describe("the Water Authority's list", () => {
  it("reads the opening date, never the date it became available", () => {
    expect(parseEcwa(ecwa)).toEqual([
      expect.objectContaining({
        id: "202600089",
        closesOn: "2027-01-19",
        says: "Erie County Water Authority gives an opening date of January 19, 2027 at 10:00am",
      }),
      expect.objectContaining({ id: "202600206", closesOn: "2027-01-13" }),
    ]);
  });

  it("does not take a post date for a missing opening date", () => {
    const one = ecwa.replace("01/19/2027 10:00am", "");
    expect(parseEcwa(one).map(({ id }) => id)).toEqual(["202600206"]);
  });

  it("is empty when nothing is listed, and fails when the page has changed", () => {
    const header = ecwa.slice(0, ecwa.indexOf('<div class="row">\n'));
    expect(parseEcwa(`${header}</div></div>`)).toEqual([]);
    expect(() => parseEcwa(ecwa.replaceAll("h4", "h5"))).toThrow(
      BidLayoutError,
    );
    expect(() => parseEcwa("<p>Bid Opportunities</p>")).toThrow(BidLayoutError);
    // The heading put in a box of its own leaves its bids elsewhere on the page.
    const at = ecwa.indexOf('<div class="row">\n');
    expect(() =>
      parseEcwa(`${header}</div></div><div>${ecwa.slice(at)}</div>`),
    ).toThrow(BidLayoutError);
  });
});

describe("the Sewer Authority's feed", () => {
  it("reads only notices that say when sealed bids are received", () => {
    expect(
      parseSewer(sewer).map(({ title, closesOn }) => [title, closesOn]),
    ).toEqual([
      [
        "Advertisement to Bid: Colorado Avenue – CSO053 SPP 337 Modifications",
        "2026-07-09",
      ],
      [
        "Advertisement to Bid: Bird Island Wastewater Treatment Plant Steam System Improvements",
        "2026-05-27",
      ],
      [
        "Advertisement to Bid: Hennepin Park GI Infrastructure Improvement Project",
        "2026-04-27",
      ],
    ]);
  });

  // As the feed has printed them; the soft hyphen is its own.
  it.each([
    [
      "*SEWER CLEANING & TELE\u00adVISING INSPECTIONS at 1 :00 P.M. local time on December 17,2025 Specifications are available",
      "2025-12-17",
    ],
    [
      "*MISCELLANEOUS SYSTEM WIDE SEWER REPAIR at 11 :00 A.M. local time on DECEMBER 17,2025 Specifications are available",
      "2025-12-17",
    ],
    [
      "at 11:00 AM , local time on THURSDAY , MARCH 6 , 2025 , for the “ Breckenridge Street Combined Sewer Overflow Control Project ”.",
      "2025-03-06",
    ],
    [
      "at its offices at 1038 City Hall, Buffalo, New York 14202, at 11:00 AM (EASTERN TIME) on Thursday, May 30th, 2024.",
      "2024-05-30",
    ],
  ])("reads the date however it is spaced: %s", (said, closesOn) => {
    const xml = `<item><title>Invitation to Bid</title><link>https://buffalosewer.org/a/</link><content:encoded><![CDATA[<p>Sealed bids for the following will be received, opened, and public\u00adly read aloud by the Buffalo Sewer Authority ${said}</p>]]></content:encoded></item>`;
    expect(parseSewer(xml).map((listing) => listing.closesOn)).toEqual([
      closesOn,
    ]);
  });

  it.each([
    [
      "at City Hall. A site visit is January 5, 2027. Bids are due January 20, 2027.",
      0,
    ],
    [
      "until January 5, 2027. The date has been extended to January 20, 2027.",
      0,
    ],
    ["until January 20, 2027. No bid may be withdrawn for 45 days.", 1],
  ])("doesn’t take another day for the deadline: %s", (said, count) => {
    const post = (body: string) =>
      `<item><title>Bid</title><link>https://buffalosewer.org/a/</link><content:encoded><![CDATA[<p>${body}</p>]]></content:encoded></item>`;
    const xml = `${post("Sealed bids will be received until May 1, 2026")}${post(`Sealed bids will be received ${said}`)}`;
    expect(parseSewer(xml)).toHaveLength(1 + count);
  });

  it("fails when no post can be read or the feed is gone", () => {
    expect(() => parseSewer("<html></html>")).toThrow(BidLayoutError);
    expect(() =>
      parseSewer(sewer.replaceAll(/sealed bids/giu, "offers")),
    ).toThrow(BidLayoutError);
  });
});
