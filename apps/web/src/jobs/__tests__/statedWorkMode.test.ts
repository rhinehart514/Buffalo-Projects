import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { statedWorkMode } from "../statedWorkMode";

/** Excerpts from published postings, 2026-10-26. */
describe("statedWorkMode", () => {
  it("reads labeled fields, with the words", () => {
    // Kaleida Health (Infor): the posting's own field block.
    expect(
      statedWorkMode(
        "Patient Account Representative",
        "Location of Job: US:NY:Buffalo   \nWork Type: Full-Time   \nOn Call Required: No   \nWork Arrangement: Onsite   \nUnion Code: U28 - SEIU 1199",
      ),
    ).toEqual({ value: "onsite", quote: "Work Arrangement: Onsite" });
    expect(
      statedWorkMode("Coder", "Work Arrangement: Hybrid   \nUnion Code: U28"),
    ).toMatchObject({ value: "hybrid" });
    // KeyBank: a heading over the value, no colon.
    expect(
      statedWorkMode(
        "Lead Accountant - Reconciliations",
        "**Work Location Category**\n\n*   Hybrid (3+ days)\n\nCOMPENSATION AND BENEFITS\n\n#LI-Remote",
      ),
    ).toEqual({
      value: "hybrid",
      quote: "Work Location Category Hybrid (3+ days)",
    });
    // StateJobsNY: the agency's telecommuting answer, as the collector lists it.
    expect(
      statedWorkMode(
        "Health Care Surveyor 2 (Nursing)",
        "<h3>Civil service details</h3><ul><li>Bargaining unit: PEF</li><li>Telecommuting allowed?: No</li></ul>",
      ),
    ).toEqual({ value: "onsite", quote: "Telecommuting allowed?: No" });
  });

  it("reads sentences about this role", () => {
    // Independent Health, Bonadio, Calspan.
    expect(
      statedWorkMode(
        "Pharmacy Technician",
        "**This position is fully onsite. Scheduling includes rotating first and second shifts.**",
      ),
    ).toEqual({ value: "onsite", quote: "This position is fully onsite" });
    expect(
      statedWorkMode(
        "Pharmacist",
        "**This position is hybrid 2 days onsite and 3 days remote.**",
      ),
    ).toMatchObject({ value: "hybrid" });
    expect(
      statedWorkMode("IT Support Specialist I", "This is an on-site position."),
    ).toMatchObject({ value: "onsite" });
    // Roswell Park, Rich Products, Ingram Micro.
    expect(
      statedWorkMode(
        "Assistant",
        "This position qualifies for a hybrid remote work arrangement.",
      ),
    ).toEqual({
      value: "hybrid",
      quote: "This position qualifies for a hybrid remote",
    });
    expect(
      statedWorkMode(
        "Demand Planner",
        "This professional will be required to work a hybrid work schedule at our world headquarters in Buffalo, NY.",
      ),
    ).toMatchObject({ value: "hybrid" });
    expect(
      statedWorkMode(
        "Partner Manager",
        "**Hybrid: 3 days onsite / 2 days remote (Buffalo, Irvine, Greer, Miami, Scottsdale)**",
      ),
    ).toMatchObject({ value: "hybrid" });
    // Delaware North.
    expect(
      statedWorkMode(
        "Call Center Supervisor",
        "Delaware North is hiring a full-time remote Call Center Supervisor to join our Reservation Center team.",
      ),
    ).toMatchObject({ value: "remote" });
    // CTG: the arrangement inside a Location field.
    expect(
      statedWorkMode(
        "General Counsel",
        "Location: Buffalo, NY (Hybrid Remote) Duties: Provide strategic legal counsel.",
      ),
    ).toEqual({
      value: "hybrid",
      quote: "Location: Buffalo, NY (Hybrid Remote)",
    });
  });

  it("reads a title segment, not a word inside the role's name", () => {
    expect(statedWorkMode("Citrix Architect - On-Site", null)).toEqual({
      value: "onsite",
      quote: "Citrix Architect - On-Site",
    });
    expect(statedWorkMode("Remote Sensing Engineer", null)).toBeNull();
    expect(statedWorkMode("Remote Monitoring Technician", null)).toBeNull();
  });

  it("never reads addresses, options, perks or duties as the arrangement", () => {
    for (const text of [
      "250 Delaware Ave, Buffalo, NY 14202",
      "Hybrid work arrangement available for candidates residing in the Buffalo/Niagara region.",
      "This position may be eligible for remote work on days when no travel to an office location is needed.",
      "*   Free Onsite Parking",
      "Responsible for maintaining and supporting various remote kiosks, which service casino guests.",
      "This interaction may be in person or over the telephone.",
      "Ability to work collaboratively in a cross-functional & hybrid team environment.",
      "*   Work with on-site equipment",
      "\\*This position will require in-office presence. Hybrid work schedules may be possible based on specific job duties.",
      // Tops: "Hybrid" is part of the role's name.
      "Tops Markets is seeking a Hybrid Clinical & Community Pharmacist to join our Pharmacy team.",
      "This is a hybrid role combining clinical and retail pharmacy duties.",
    ]) {
      expect(statedWorkMode("Role", text)).toBeNull();
    }
  });

  it("does not read part of a split week as on site", () => {
    // Northwest Bank.
    expect(
      statedWorkMode(
        "CRE Credit Analyst II or III",
        "_This position is onsite Monday - Thursday. Fridays are an optional work from home day._",
      ),
    ).toBeNull();
  });

  it("states nothing when the posting contradicts itself", () => {
    // Northwest Bank tags both.
    expect(
      statedWorkMode(
        "Sr. Account Executive",
        "#LI-EK1 #LI-remote #LI-hybrid Northwest is an equal opportunity employer.",
      ),
    ).toBeNull();
    // KeyBank: a pasted tag against text that says otherwise.
    expect(
      statedWorkMode(
        "Senior Product Manager",
        "Role will typically be hybrid 3 days a week in office if a candidate is located near a KeyBank location.\n\n#LI-Remote",
      ),
    ).toBeNull();
    expect(
      statedWorkMode(
        "Analyst - Remote",
        "This position is fully onsite at our Buffalo office.",
      ),
    ).toBeNull();
    // A tag alone, with nothing in the text against it, is the employer's word.
    expect(statedWorkMode("Analyst", "Join our team.\n\n#LI-Hybrid")).toEqual({
      value: "hybrid",
      quote: "#LI-Hybrid",
    });
  });
});

describe("statedWorkMode, November 2026 statements", () => {
  it("reads the role sentences the October readers missed", () => {
    for (const [text, value] of [
      [
        "This role can be done 100% remotely from anywhere in the US.",
        "remote",
      ],
      [
        "*   Able to work a hybrid schedule - 4 days per week in the office",
        "hybrid",
      ],
      [
        "**Location:  Hybrid based out of Brooklyn OH or Amherst NY**",
        "hybrid",
      ],
      ["Location: In-office at our Amherst, NY location", "onsite"],
      ["*   Position is on-site and not eligible for remote work.", "onsite"],
      [
        "This position is expected to be an onsite position in Buffalo, NY.",
        "onsite",
      ],
      [
        "This is a full-time, in-office position with core hours of 8:30 a.m. to 4:30 p.m.",
        "onsite",
      ],
      [
        "This position follows a hybrid work arrangement requiring three days per week onsite.",
        "hybrid",
      ],
    ] as const) {
      expect(statedWorkMode("Analyst", text)?.value, text).toBe(value);
    }
  });

  it("still reads no option or perk as an arrangement", () => {
    expect(
      statedWorkMode(
        "Analyst",
        "This is a campus-based position with the possibility of hybrid work.",
      ),
    ).toBeNull();
  });
});
