import { z } from "zod";

import type {
  LiquorLicenseApplication,
  PremisesKind,
  Provenance,
} from "./schema";
import { cleanText, socrataText, sourceDay } from "./socrataRow";
import { SLA_PENDING_LICENSES, socrataRecordUrl, wnyCounty } from "./sources";

/**
 * License descriptions the SLA publishes, grouped by where the alcohol is
 * drunk. On-premises: served to drink at the place (restaurants, bars, hotels,
 * clubs, caterers, venues). Off-premises: sold to take away (grocery, liquor,
 * wine and drug stores, farm markets). Maker or wholesale: produced, imported
 * or sold to the trade. Anything not listed is "other", so a new description
 * is never counted as on-premises by guess. Descriptions are matched as the
 * SLA spells them, ignoring case and a Summer or Winter season prefix.
 */
const ON_PREMISES = new Set([
  "restaurant",
  "food & beverage business",
  "catering establishment",
  "hotel",
  "hotel liquor",
  "club",
  "for-profit club",
  "cabaret",
  "night club",
  "tavern miscellaneous",
  "bowling establishment",
  "ice skating venue",
  "golf venue",
  "athletic/sporting event/expositions/large gathering venue",
  "outdoor athletic fields and stadiums",
  "legitimate theatre",
  "concert hall",
  "vessel",
  "railroad car",
  "bed & breakfast",
  "corporate dining",
  "restaurant brewer",
]);

const OFF_PREMISES = new Set([
  "grocery store",
  "liquor store",
  "wine store",
  "drug store",
  "roadside farm market",
]);

const MAKER_OR_WHOLESALE = new Set([
  "farm brewer",
  "micro-brewer",
  "micro-brewer 3 year",
  "farm winery",
  "microfarm winery",
  "farm cidery",
  "farm meadery",
  "brand owner",
  "importer",
  "wholesale beer",
  "wholesale beer (retail)",
  "wholesale liquor",
  "wholesale wine",
  "direct shipper wine",
]);

export function premisesKind(description: string): PremisesKind {
  const key = description
    .toLowerCase()
    .replace(/\s+/gu, " ")
    .trim()
    .replace(/^(?:summer|winter) /u, "");
  if (ON_PREMISES.has(key)) {
    return "on-premises";
  }
  if (OFF_PREMISES.has(key)) {
    return "off-premises";
  }
  if (MAKER_OR_WHOLESALE.has(key) || key.startsWith("distiller")) {
    return "maker-or-wholesale";
  }
  return "other";
}

/** The SLA pending-license fields this module reads, as the API sends them. */
export const SlaPendingRowSchema = z.object({
  application_id: socrataText,
  premises_county: socrataText,
  type: socrataText,
  class: socrataText,
  description: socrataText,
  legalname: socrataText,
  dba: socrataText,
  actual_address_of_premises: socrataText,
  additional_address_information: socrataText,
  city: socrataText,
  zip_code: socrataText,
  received_date: socrataText,
  status: socrataText,
});
export type SlaPendingRow = z.output<typeof SlaPendingRowSchema>;

export type NormalizedLiquorLicense = Omit<LiquorLicenseApplication, "ledger">;

export type LiquorRowOutcome =
  | { kind: "record"; record: NormalizedLiquorLicense }
  | { kind: "outside-wny"; county: string | null }
  | { kind: "unreadable"; reason: string };

/**
 * One SLA pending-license row as a record: only the fields the SLA publishes,
 * cleaned of extra whitespace, with where it came from. Rows outside the
 * eight Western New York counties are left out here as well as in the query.
 */
export function normalizeLiquorRow(
  row: SlaPendingRow,
  retrievedAt: string,
): LiquorRowOutcome {
  const rawCounty = cleanText(row.premises_county);
  const county = wnyCounty(rawCounty ?? undefined);
  if (!county) {
    return { kind: "outside-wny", county: rawCounty };
  }
  const applicationId = cleanText(row.application_id);
  if (!applicationId) {
    return { kind: "unreadable", reason: "no application_id" };
  }
  const description = cleanText(row.description);
  if (!description) {
    return {
      kind: "unreadable",
      reason: `${applicationId} has no description`,
    };
  }
  const receivedDate = sourceDay(cleanText(row.received_date));
  if (!receivedDate) {
    return {
      kind: "unreadable",
      reason: `${applicationId} has no received date`,
    };
  }
  const provenance: Provenance = {
    datasetId: SLA_PENDING_LICENSES.id,
    recordId: applicationId,
    retrievedAt,
    sourceUrl: socrataRecordUrl(SLA_PENDING_LICENSES.id, {
      application_id: applicationId,
    }),
  };
  const additional = cleanText(row.additional_address_information);
  const street = cleanText(row.actual_address_of_premises) ?? "";
  return {
    kind: "record",
    record: {
      id: `nys-sla:${applicationId}`,
      applicationId,
      county,
      licenseType: cleanText(row.type) ?? "",
      licenseClass: cleanText(row.class) ?? "",
      description,
      premises: premisesKind(description),
      legalName: cleanText(row.legalname) ?? "",
      dba: cleanText(row.dba),
      address: additional ? `${street}, ${additional}` : street,
      city: cleanText(row.city) ?? "",
      zip: cleanText(row.zip_code),
      receivedDate,
      status: cleanText(row.status) ?? "",
      provenance,
    },
  };
}
