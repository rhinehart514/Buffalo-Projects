import { describe, expect, it } from "vitest";

import {
  grantsGovDateToIso,
  mapOppStatus,
  normalizeGrantsGovHit,
  normalizeGrantsGovResponse,
} from "@/services/grantsGovService";

const INGESTED_ON = "2026-06-13";

// A realistic hit, shaped exactly like the live search2 `data.oppHits[]`.
const LIVE_HIT = {
  id: "359671",
  number: "PA-27-100",
  title: "NIH, CDC and FDA Small Business Innovation Research Grant",
  agency: "National Institutes of Health",
  openDate: "05/28/2026",
  closeDate: "04/05/2027",
  oppStatus: "posted",
  docType: "synopsis",
  cfdaList: ["93.143"],
};

describe("grantsGovDateToIso", () => {
  it("converts MM/DD/YYYY to ISO YYYY-MM-DD", () => {
    expect(grantsGovDateToIso("04/05/2027")).toBe("2027-04-05");
  });

  it("returns null for an empty string", () => {
    expect(grantsGovDateToIso("")).toBe(null);
  });

  it("returns null for a non-date / wrong format (never coerced)", () => {
    expect(grantsGovDateToIso("2027-04-05")).toBe(null);
    expect(grantsGovDateToIso("soon")).toBe(null);
  });

  it("returns null for an out-of-range month or day", () => {
    expect(grantsGovDateToIso("13/05/2027")).toBe(null);
    expect(grantsGovDateToIso("04/40/2027")).toBe(null);
  });
});

describe("mapOppStatus", () => {
  it("maps posted to an open-reading status", () => {
    expect(mapOppStatus("posted")).toBe("open-grants-gov");
  });

  it("maps closed/archived to over-reading statuses", () => {
    expect(mapOppStatus("closed").startsWith("closed")).toBe(true);
    expect(mapOppStatus("archived").startsWith("closed")).toBe(true);
  });

  it("maps forecasted to a non-open (unverified) status", () => {
    expect(mapOppStatus("forecasted").startsWith("unverified")).toBe(true);
  });

  it("falls back to unverified for an unknown status", () => {
    expect(mapOppStatus("mystery")).toBe("unverified");
  });
});

describe("normalizeGrantsGovHit", () => {
  it("normalizes a live hit faithfully into the Opportunity shape", () => {
    const o = normalizeGrantsGovHit(LIVE_HIT, INGESTED_ON);
    expect(o).not.toBe(null);
    expect(o).toMatchObject({
      id: "grants-gov-359671",
      name: LIVE_HIT.title,
      type: "grant",
      host: "National Institutes of Health",
      geography: "national",
      status: "open-grants-gov",
      deadline: "2027-04-05",
      lastVerified: INGESTED_ON,
      isRolling: false,
    });
    // Verbatim closeDate quoted in the cadence text — never reformatted.
    expect(o?.deadlineOrCadence).toBe("Closes 04/05/2027");
    // Real, resolvable source URL keyed on the opp id.
    expect(o?.sourceUrl).toContain("359671");
  });

  it("treats a hit with no closeDate as rolling with a null deadline", () => {
    const o = normalizeGrantsGovHit(
      { ...LIVE_HIT, closeDate: "" },
      INGESTED_ON,
    );
    expect(o?.deadline).toBe(null);
    expect(o?.isRolling).toBe(true);
    expect(o?.deadlineOrCadence).toBe("Rolling");
  });

  it("drops a hit with no title (never fabricates content)", () => {
    expect(normalizeGrantsGovHit({ ...LIVE_HIT, title: "" }, INGESTED_ON)).toBe(
      null,
    );
  });

  it("drops a hit with neither a number nor an id", () => {
    expect(
      normalizeGrantsGovHit({ ...LIVE_HIT, id: "", number: "" }, INGESTED_ON),
    ).toBe(null);
  });
});

describe("normalizeGrantsGovResponse", () => {
  it("normalizes every usable hit and drops the rest", () => {
    const payload = {
      errorcode: 0,
      data: {
        oppHits: [LIVE_HIT, { ...LIVE_HIT, id: "2", title: "" }],
      },
    };
    const out = normalizeGrantsGovResponse(payload, INGESTED_ON);
    expect(out).toHaveLength(1);
    expect(out[0]?.id).toBe("grants-gov-359671");
  });

  it("returns [] when oppHits is missing or malformed", () => {
    expect(normalizeGrantsGovResponse({}, INGESTED_ON)).toEqual([]);
    expect(
      normalizeGrantsGovResponse({ data: { oppHits: undefined } }, INGESTED_ON),
    ).toEqual([]);
  });
});
