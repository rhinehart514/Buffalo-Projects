import { describe, expect, it } from "vitest";

import { getJobRoles, monthLabel, roleTitle } from "./roles";

import { pageTitle, TITLE_LIMIT } from "@/lib/searchSnippet";

describe("role page titles", () => {
  it("lead with the role and count, and fit a search result", () => {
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
    for (const role of getJobRoles().roles.filter((entry) => entry.indexable)) {
      expect(pageTitle(roleTitle(role)).length).toBeLessThanOrEqual(
        TITLE_LIMIT,
      );
    }
  });

  it("dates the pay page by its month in Buffalo", () => {
    expect(monthLabel("2026-11-01T03:00:00.000Z")).toBe("October 2026");
  });
});
