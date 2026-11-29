import { createHash } from "node:crypto";

import type { OutputDetails, ProductionRecord } from "./contracts";

import { addDays, calendarDay, dayNumber, weekStart } from "@/time/buffaloDate";

export function validateOutputDates(details: OutputDetails, now: Date): void {
  if (weekStart(details.week) !== details.week) {
    throw new RangeError("Operating weeks begin Monday");
  }
  const date = dayNumber(details.qualifiedOn);
  if (
    date < dayNumber(details.week) ||
    date >= dayNumber(addDays(details.week, 7))
  ) {
    throw new RangeError("The qualifying date must fall inside the named week");
  }
  if (details.qualifiedOn > calendarDay(now)) {
    throw new RangeError("A future output has not shipped");
  }
}

export function publicOutput(record: ProductionRecord) {
  if (!outputIsApproved(record)) {
    return null;
  }
  return {
    id: record.id,
    revision: record.revision,
    week: record.details.week,
    title: record.details.title,
    result: record.details.result,
    qualifiedOn: record.details.qualifiedOn,
    recordedAt: record.createdAt,
    approvedAt: record.approvedAt,
    artifactUrl: record.details.artifactUrl,
    artifactVersion: record.details.artifactVersion,
    maintainer: record.details.maintainer,
    shipped: record.details.shipment !== null,
    opened: record.details.opened !== null,
    shipment: record.details.shipment,
    openSource: record.details.opened,
    evidenceStatus: "publisher-attested" as const,
    url: `https://buffaloprojects.com/production/${record.id}`,
  };
}

/** An output shows only what its owner wrote, so that is all the approval covers. */
export function outputFingerprint(details: OutputDetails): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        details.week,
        details.title,
        details.result,
        details.qualifiedOn,
        details.artifactUrl,
        details.artifactVersion,
        details.maintainer,
        details.shipment && [
          details.shipment.deliveryEvidenceUrl,
          details.shipment.usableResult,
        ],
        details.opened && [
          details.opened.sourceUrl,
          details.opened.license,
          details.opened.licenseUrl,
          details.opened.readmeUrl,
          details.opened.instructionsUrl,
          details.opened.limitations,
          details.opened.contributionUrl,
          details.opened.rightsConfirmed,
          details.opened.cleanCheckoutVerified,
        ],
      ]),
    )
    .digest("hex");
}

export function outputIsApproved(
  record: ProductionRecord,
): record is ProductionRecord & { approvedAt: string } {
  return (
    record.publication === "published" &&
    record.approvedAt !== null &&
    record.sourceFingerprint === outputFingerprint(record.details)
  );
}
