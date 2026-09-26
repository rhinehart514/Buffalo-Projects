import type { OutputDetails, ProductionRecord } from "./contracts";

import {
  addDays,
  calendarDay,
  dayNumber,
  weekStart,
} from "@/building/calendar";

export function validateOutputDates(details: OutputDetails, now: Date): void {
  if (weekStart(details.week) !== details.week)
    {throw new RangeError("Operating weeks begin Monday");}
  const date = dayNumber(details.qualifiedOn);
  if (
    date < dayNumber(details.week) ||
    date >= dayNumber(addDays(details.week, 7))
  ) {
    throw new RangeError("The qualifying date must fall inside the named week");
  }
  if (details.qualifiedOn > calendarDay(now))
    {throw new RangeError("A future output has not shipped");}
}

export function publicOutput(record: ProductionRecord) {
  if (record.publication !== "published" || !record.approvedAt) {return null;}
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

export function productionLedger(
  records: readonly ProductionRecord[],
  firstWeek: string,
  weeks: number,
  now: Date,
) {
  if (!Number.isInteger(weeks) || weeks < 1 || weeks > 52)
    {throw new RangeError("Use 1 to 52 weeks");}
  if (weekStart(firstWeek) !== firstWeek)
    {throw new RangeError("Ledger starts on Monday");}
  const currentWeek = weekStart(calendarDay(now));
  return Array.from({ length: weeks }, (_, index) => {
    const week = addDays(firstWeek, index * 7);
    const outputs = records
      .filter((record) => record.details.week === week)
      .flatMap((record) => {
        const output = publicOutput(record);
        return output ? [output] : [];
      });
    const status = outputs.some((output) => output.shipped)
      ? "shipped"
      : outputs.some((output) => output.opened)
        ? "opened"
        : week < currentWeek
          ? "missed"
          : week === currentWeek
            ? "pending"
            : "upcoming";
    return { week, status, outputs };
  });
}
