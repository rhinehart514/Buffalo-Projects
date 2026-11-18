import { describe, expect, it } from "vitest";

import idaRows from "./__fixtures__/ida-project-rows.json";
import slaRows from "./__fixtures__/sla-pending-rows.json";
import { latestReportPerAuthority, normalizeIdaRow } from "./idaProjects";
import { normalizeLiquorRow, premisesKind } from "./liquorLicenses";
import { slaWnyWhere, wnyCounty } from "./sources";

const AT = "2026-11-17T12:00:00.000Z";

function sla(applicationId: string) {
  const row = slaRows.find((entry) => entry.application_id === applicationId);
  if (!row) {
    throw new Error(`fixture ${applicationId} missing`);
  }
  return row;
}

describe("the WNY county filter", () => {
  it("accepts the eight counties however the source cases them", () => {
    expect(wnyCounty("Erie")).toBe("Erie");
    expect(wnyCounty(" niagara ")).toBe("Niagara");
    expect(wnyCounty("CATTARAUGUS")).toBe("Cattaraugus");
  });

  it("rejects every other county and blanks", () => {
    expect(wnyCounty("Monroe")).toBeNull();
    expect(wnyCounty("Westchester")).toBeNull();
    expect(wnyCounty("")).toBeNull();
    expect(wnyCounty(undefined)).toBeNull();
  });

  it("asks the SLA for exactly the eight counties", () => {
    expect(slaWnyWhere()).toBe(
      "premises_county in('Erie','Niagara','Chautauqua','Cattaraugus','Allegany','Wyoming','Genesee','Orleans')",
    );
  });

  it("drops a row outside WNY even when the query let it through", () => {
    expect(normalizeLiquorRow(sla("NA-0340-26-123926"), AT)).toEqual({
      kind: "outside-wny",
      county: "Westchester",
    });
  });
});

describe("normalizing an SLA pending license", () => {
  it("keeps what the SLA states, with where and when it was read", () => {
    const outcome = normalizeLiquorRow(sla("NA-0346-26-332033"), AT);
    expect(outcome.kind).toBe("record");
    if (outcome.kind !== "record") {
      return;
    }
    expect(outcome.record).toMatchObject({
      id: "nys-sla:NA-0346-26-332033",
      applicationId: "NA-0346-26-332033",
      county: "Erie",
      description: "Catering Establishment",
      premises: "on-premises",
      legalName: "OGP Hospitality LLC",
      dba: "Osteria/Occassions/Osteria 166",
      address: "1841 Whitehaven Rd",
      city: "Grand Island",
      receivedDate: "2026-10-28",
      provenance: {
        datasetId: "f8i8-k2gm",
        recordId: "NA-0346-26-332033",
        retrievedAt: AT,
        sourceUrl:
          "https://data.ny.gov/resource/f8i8-k2gm.json?application_id=NA-0346-26-332033",
      },
    });
  });

  it("reads the received day from the source's local timestamp without shifting it", () => {
    const outcome = normalizeLiquorRow(
      { ...sla("NA-0370-26-332370"), received_date: "2026-10-30T23:59:00.000" },
      AT,
    );
    expect(outcome.kind === "record" && outcome.record.receivedDate).toBe(
      "2026-10-30",
    );
  });

  it("refuses a row without an application id or received date", () => {
    const row = sla("NA-0370-26-332370");
    expect(normalizeLiquorRow({ ...row, application_id: " " }, AT).kind).toBe(
      "unreadable",
    );
    expect(
      normalizeLiquorRow({ ...row, received_date: undefined }, AT).kind,
    ).toBe("unreadable");
  });

  it("groups licenses by the SLA's own description", () => {
    expect(premisesKind("Restaurant")).toBe("on-premises");
    expect(premisesKind("Summer Food & beverage business")).toBe("on-premises");
    expect(premisesKind("Summer Hotel Liquor")).toBe("on-premises");
    expect(premisesKind("Grocery Store")).toBe("off-premises");
    expect(premisesKind("Liquor Store")).toBe("off-premises");
    expect(premisesKind("Farm Cidery")).toBe("maker-or-wholesale");
    expect(premisesKind("Distiller Class D (Farm Distiller)")).toBe(
      "maker-or-wholesale",
    );
    // A description we have not reviewed is never counted as on-premises.
    expect(premisesKind("Off Premises Caterer Establishment")).toBe("other");
    expect(premisesKind("Something New")).toBe("other");
  });

  it("normalizes every WNY fixture row", () => {
    const kinds = slaRows.map((row) => normalizeLiquorRow(row, AT).kind);
    expect(kinds.filter((kind) => kind === "record")).toHaveLength(
      slaRows.length - 1,
    );
  });
});

describe("normalizing an IDA project report", () => {
  it("keeps the IDA's own figures, fractions included", () => {
    const row = idaRows.find((entry) => entry.project_code === "10807")!;
    const outcome = normalizeIdaRow(
      { ...row, original_estimate_of_jobs_to_be_created: "2.5" },
      AT,
    );
    expect(outcome.kind).toBe("record");
    if (outcome.kind !== "record") {
      return;
    }
    expect(outcome.record).toMatchObject({
      id: "nys-abo-ida:Erie County Industrial Development Agency:10807",
      county: "Erie",
      fiscalYearEnd: "2024-12-31",
      approvedDate: "2024-08-28",
      jobsToBeCreatedEstimate: 2.5,
      provenance: {
        datasetId: "9rtk-3fkw",
        recordId: "Erie County Industrial Development Agency|10807|2024-12-31",
      },
    });
  });

  it("leaves out IDAs outside WNY", () => {
    const monroe = idaRows.find((entry) =>
      entry.authority_name.startsWith("Monroe"),
    )!;
    expect(normalizeIdaRow(monroe, AT).kind).toBe("outside-wny");
  });

  it("keeps each authority's latest fiscal year only", () => {
    const records = idaRows.flatMap((row) => {
      const outcome = normalizeIdaRow(row, AT);
      return outcome.kind === "record" ? [outcome.record] : [];
    });
    const niagara = latestReportPerAuthority(records).filter(
      (record) => record.county === "Niagara",
    );
    expect(niagara.map((record) => record.fiscalYearEnd)).toEqual([
      "2024-12-31",
    ]);
  });
});
