import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PublicRecordsSection } from "./PublicRecordsSection";

import { readBundledSnapshot } from "@/data/bundledSnapshots";
import { publicRecordCounts } from "@/publicRecords/counts";
import { PublicRecordsSnapshotSchema } from "@/publicRecords/schema";

const snapshot = readBundledSnapshot(
  "publicRecords",
  PublicRecordsSnapshotSchema,
);
const counts = publicRecordCounts(snapshot);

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

  it("never says anyone will hire", () => {
    const { container } = render(<PublicRecordsSection counts={counts} />);
    expect(container.textContent).not.toMatch(
      /will hire|hiring plan|expected jobs/iu,
    );
  });
});
