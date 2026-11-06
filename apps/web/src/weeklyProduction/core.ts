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
  if (record.publication !== "published" || !record.approvedAt) {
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
