import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PublicRecordsSection } from "./PublicRecordsSection";

import { readBundledSnapshot } from "@/data/bundledSnapshots";
import { publicRecordCounts } from "@/publicRecords/counts";
import { PublicRecordsSnapshotSchema } from "@/publicRecords/schema";

const snapshot = readBundledSnapshot(
  "publicRecords",
  PublicRecordsSnapshotSchema,
);
const counts = publicRecordCounts(snapshot);

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the Opening soon section", () => {
  it("leads with the region count, labelled as records, with the window", () => {
    render(<PublicRecordsSection counts={counts} />);
    expect(
      screen.getByRole("heading", { name: "Opening soon: public records" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        `${counts.liquor.region.receivedOnPremises} new on-premises liquor license applications in Western New York in the last 30 days.`,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/counts of public records, not of jobs or openings/u),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "public-records.csv" }),
    ).toHaveAttribute("href", "/data/jobs/public-records.csv");
  });

  it("names no business, address or applicant from the records", () => {
    const { container } = render(<PublicRecordsSection counts={counts} />);
    const text = container.textContent ?? "";
    for (const record of snapshot.liquorLicenses.records.slice(0, 50)) {
      if (record.legalName.length > 6) {
        expect(text).not.toContain(record.legalName);
      }
      if (record.address.length > 6) {
        expect(text).not.toContain(record.address);
      }
    }
    for (const record of snapshot.idaProjects.records.slice(0, 50)) {
      if (record.applicantName && record.applicantName.length > 6) {
        expect(text).not.toContain(record.applicantName);
      }
    }
  });

  it("says it publishes counts only, until the named view opens", () => {
    render(<PublicRecordsSection counts={counts} />);
    expect(
      screen.getByText(/We publish counts only, with no business named\./u),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "listed by business name" }),
    ).toBeNull();
  });

  it("links the named view once it is open", () => {
    vi.stubEnv("PUBLIC_RECORDS_NAMED_OPEN", "1");
    render(<PublicRecordsSection counts={counts} />);
    expect(
      screen.getByRole("link", { name: "listed by business name" }),
    ).toHaveAttribute("href", "/data/filings");
    expect(screen.queryByText(/no business named/u)).toBeNull();
  });

  it("never says anyone will hire", () => {
    const { container } = render(<PublicRecordsSection counts={counts} />);
    expect(container.textContent).not.toMatch(
      /will hire|hiring plan|expected jobs/iu,
    );
  });
});
