import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { JobReportsTab } from "./JobReportsTab";

import type { JobReportSummary } from "@/jobs/reports/schema";
import {
  mockAuthSignedIn,
  mockAuthSignedOut,
} from "@/test/setup/firebase-mocks";

const zero = {
  closed: 0,
  "wrong-pay": 0,
  "wrong-location": 0,
  "wrong-date": 0,
  "not-real": 0,
  other: 0,
};

const summary: JobReportSummary = {
  since: "2026-10-09T14:00:00.000Z",
  days: 7,
  total: 3,
  truncated: false,
  reasons: { ...zero, closed: 2, "wrong-pay": 1 },
  groups: [
    {
      employer: "ACV Auctions",
      sourceId: "source-1",
      sourceOrganization: "43North",
      total: 3,
      listings: 2,
      reporters: 2,
      reasons: { ...zero, closed: 2, "wrong-pay": 1 },
      latestAt: "2026-10-16T09:00:00.000Z",
    },
  ],
  recent: [
    {
      id: "r1",
      jobId: "acv-auctions-support-abc",
      jobRecordId: "source-1:42",
      employer: "ACV Auctions",
      sourceId: "source-1",
      sourceOrganization: "43North",
      reason: "closed",
      note: "Link 404s",
      createdAt: "2026-10-16T09:00:00.000Z",
    },
  ],
};

afterEach(() => mockAuthSignedOut());

beforeEach(() => {
  mockAuthSignedIn();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ ok: true, data: summary })),
  );
});

it("groups reports by employer and source for the weekly review", async () => {
  render(<JobReportsTab />);
  expect(
    await screen.findByText(/3 reports in the last 7 days/u),
  ).toBeVisible();
  expect(screen.getByRole("cell", { name: "43North" })).toBeVisible();
  expect(
    screen.getAllByText("Closed or link doesn't work 2 · Wrong pay 1"),
  ).toHaveLength(2);
  expect(screen.getByRole("link", { name: "ACV Auctions" })).toHaveAttribute(
    "href",
    "/jobs/acv-auctions-support-abc",
  );
  expect(screen.getByText("Link 404s")).toBeVisible();
  expect(fetch).toHaveBeenCalledWith(
    "/api/admin/job-reports?days=7",
    expect.anything(),
  );
});

it("says so when nobody reported anything", async () => {
  vi.mocked(fetch).mockResolvedValueOnce(
    Response.json({
      ok: true,
      data: { ...summary, total: 0, reasons: zero, groups: [], recent: [] },
    }),
  );
  render(<JobReportsTab />);
  expect(
    await screen.findByText("No one reported a listing in this window."),
  ).toBeVisible();
});
