import { describe, expect, it } from "vitest";

import { isContactLine, parseBackground } from "./parse";

const NOW = new Date("2026-11-13T15:00:00Z");

const DANA = `Dana Whitfield
Buffalo, NY · dana.w@example.com · (716) 555-0134
linkedin.com/in/danaw

EXPERIENCE
Medical Billing Coordinator, Kaleida Health
Jan 2019 – Oct 2026
- Processed insurance claims and appeals using Epic and ICD-10 codes
- Reconciled patient accounts in Excel every week
Front Desk Associate | Buffalo Medical Group | 2015 - 2018
- Scheduled patients and handled cash

SKILLS
Epic, ICD-10, Medical terminology, Excel, HIPAA`;

describe("parseBackground", () => {
  const background = parseBackground(DANA, NOW);

  it("never keeps a line someone could reach the person by", () => {
    expect(background.lines.join("\n")).not.toMatch(/@|555|linkedin/);
    expect(isContactLine("12 Elmwood Ave")).toBe(true);
  });

  it("names each role from the person's own line, with its dates", () => {
    expect(background.roles).toEqual([
      {
        title: "Medical Billing Coordinator",
        at: "Kaleida Health",
        when: "Jan 2019 – Oct 2026",
      },
      {
        title: "Front Desk Associate",
        at: "Buffalo Medical Group",
        when: "2015 - 2018",
      },
    ]);
  });

  it("keeps where they are, but not as a contact line", () => {
    // The place line also carries an email, so the whole line goes.
    expect(background.place).toBeNull();
    expect(parseBackground("Lives in Buffalo, NY", NOW).place).toBe(
      "Buffalo, NY",
    );
  });

  it("keeps the lines under Skills as listed, and drops headings", () => {
    expect(background.listed).toEqual([
      "Epic, ICD-10, Medical terminology, Excel, HIPAA",
    ]);
    expect(background.lines).not.toContain("EXPERIENCE");
    expect(background.saidAt).toBe(NOW.toISOString());
  });

  it("reads nothing into an empty paste", () => {
    expect(parseBackground("   \n", NOW)).toMatchObject({
      lines: [],
      roles: [],
      listed: [],
    });
  });
});
