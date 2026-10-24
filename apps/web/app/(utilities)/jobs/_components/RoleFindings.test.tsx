import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RoleFindings } from "./RoleFindings";

import type { JobRoleSummary } from "@/queries/jobRoles";

const ROLE: JobRoleSummary = {
  slug: "tellers",
  path: "/jobs/role/tellers",
  code: "43-3071.00",
  socCode: "43-3071",
  title: "Tellers",
  name: "Teller",
  majorGroup: "43",
  majorGroupLabel: "Office and administrative support",
  openings: 12,
  indexable: true,
  employers: 3,
  postingsWithPay: 9,
  pay: [
    {
      period: "hour",
      postings: 9,
      employers: 3,
      low: 15.5,
      high: 31.14,
      medianLow: 18,
      medianHigh: 26.21,
    },
  ],
};

describe("RoleFindings", () => {
  it("shows the pay employers posted, dated, with its sample", () => {
    render(<RoleFindings role={ROLE} checkedAt="2026-10-19T20:15:26.468Z" />);
    expect(
      screen.getByRole("heading", {
        name: "What Buffalo employers are posting",
      }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        /9 of 12 current tellers openings list pay, as of October 19, 2026/,
      ),
    ).toBeTruthy();
    const row = screen.getByRole("row", { name: /Hourly/ });
    expect(within(row).getByText("9 from 3 employers")).toBeTruthy();
    expect(within(row).getByText("$15.50")).toBeTruthy();
    expect(within(row).getByText("$18.00–$26.21")).toBeTruthy();
    expect(within(row).getByText("$31.14")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "How the index works" })
        .getAttribute("href"),
    ).toBe("/methodology/jobs-and-events");
    expect(screen.getByText(/O\*NET 31\.0 Database/)).toBeTruthy();
  });

  it("says so when no posting lists pay, and estimates nothing", () => {
    render(
      <RoleFindings
        role={{ ...ROLE, postingsWithPay: 0, pay: [] }}
        checkedAt="2026-10-19T20:15:26.468Z"
      />,
    );
    expect(screen.queryByRole("table")).toBeNull();
    expect(
      screen.getByText(/None of the 12 current openings lists pay/),
    ).toBeTruthy();
  });
});
