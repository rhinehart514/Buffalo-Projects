import { describe, expect, it } from "vitest";

import {
  ADMIN_SECTIONS,
  DEFAULT_TAB,
  adminHref,
  tabFromParam,
} from "./sections";

describe("admin sections", () => {
  it("opens the tab the address names, so a section can be linked", () => {
    expect(tabFromParam("users")).toBe("users");
    expect(tabFromParam("employer-reads")).toBe("employer-reads");
  });

  it("falls back to the default for a missing or unknown tab", () => {
    expect(tabFromParam(null)).toBe(DEFAULT_TAB);
    expect(tabFromParam("nope")).toBe(DEFAULT_TAB);
    // Outcomes is its own page, never a tab of /admin.
    expect(tabFromParam("outcomes")).toBe(DEFAULT_TAB);
  });

  it("links every section once, and Outcomes to its own page", () => {
    const keys = ADMIN_SECTIONS.map((section) => section.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(adminHref("outcomes")).toBe("/admin/actions");
    expect(adminHref("logs")).toBe("/admin?tab=logs");
    expect(adminHref("cohort")).toBe("/admin?tab=cohort");
  });

  it("opens on the overview, which is admin's own address", () => {
    expect(DEFAULT_TAB).toBe("overview");
    expect(adminHref("overview")).toBe("/admin");
    expect(tabFromParam("overview")).toBe("overview");
  });
});
