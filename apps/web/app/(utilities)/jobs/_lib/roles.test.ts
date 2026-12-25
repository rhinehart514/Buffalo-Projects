import { describe, expect, it } from "vitest";

import { getJobRoles, monthLabel, roleSearchName, roleTitle } from "./roles";

import { pageTitle, TITLE_LIMIT } from "@/lib/searchSnippet";

describe("role page titles", () => {
  it("lead with the role and count, and fit a search result", async () => {
    expect(roleTitle({ name: "Registered Nurse", openings: 44 })).toBe(
      "Registered Nurse Jobs in Buffalo, NY: 44 openings",
    );
    expect(roleTitle({ name: "Teller", openings: 1 })).toBe(
      "Teller Jobs in Buffalo, NY: 1 opening",
    );
    expect(
      roleTitle({
        name: "Securities, Commodities, and Financial Services Sales Agents",
        openings: 5,
      }),
    ).toBe("Securities, Commodities, and Financial Services Sales Agents");
    expect(
      roleTitle({
        name: "First-Line Supervisors of Non-Retail Sales Workers and Their Teams",
        openings: 2,
      }),
    ).toBe("First-Line Supervisors of Non-Retail Sales Workers…");
    const { roles } = await getJobRoles();
    for (const role of roles.filter((entry) => entry.indexable)) {
      expect(pageTitle(roleTitle(role)).length).toBeLessThanOrEqual(
        TITLE_LIMIT,
      );
    }
  });

  it("lead with the searched short form and keep the full name", () => {
    const lpn = {
      slug: "licensed-practical-and-licensed-vocational-nurses",
      name: "Licensed Practical Nurse",
    };
    expect(roleTitle({ ...lpn, openings: 61 })).toBe(
      "LPN (Licensed Practical Nurse) Jobs in Buffalo: 61 openings",
    );
    expect(roleTitle({ ...lpn, openings: 1 })).toBe(
      "LPN (Licensed Practical Nurse) Jobs in Buffalo: 1 opening",
    );
    expect(
      roleTitle({
        slug: "registered-nurses",
        name: "Registered Nurse",
        openings: 145,
      }),
    ).toBe("RN (Registered Nurse) Jobs in Buffalo, NY: 145 openings");
    // Too long with both names: the searched form and the count stay.
    expect(
      roleTitle({
        slug: "medical-and-health-services-managers",
        name: "Medical and Health Services Managers",
        openings: 4,
      }),
    ).toBe("Healthcare Administrator Jobs in Buffalo, NY: 4 openings");
    // A role without a short form, or whose name already is one, is unchanged.
    expect(roleSearchName({ slug: "tellers", name: "Teller" })).toBeNull();
    expect(roleTitle({ slug: "tellers", name: "Teller", openings: 24 })).toBe(
      "Teller Jobs in Buffalo, NY: 24 openings",
    );
  });

  it("dates the pay page by its month in Buffalo", () => {
    expect(monthLabel("2026-11-01T03:00:00.000Z")).toBe("October 2026");
  });
});
