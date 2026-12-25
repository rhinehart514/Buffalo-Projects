import { z } from "zod";

/** What one lookup in the City of Buffalo's own records answers. */

export const recordSourceSchema = z.object({
  name: z.string(),
  publisher: z.string(),
  url: z.url(),
  ok: z
    .boolean()
    .describe("false: this source did not answer, so its records are missing"),
  checkedAt: z.iso.datetime().nullable(),
  updatedAt: z.iso
    .datetime()
    .nullable()
    .describe("When the publisher last changed the dataset, if it says"),
});
export type RecordSource = z.infer<typeof recordSourceSchema>;

const day = z.iso.date().nullable();
const recordUrl = z.url().describe("This record at the source");

export const zoningRecordSchema = z.object({
  address: z.string(),
  zone: z.string(),
  zoneName: z.string().nullable(),
  basis: z
    .enum(["address", "parcel", "nearby"])
    .describe(
      "address: the city lists this address. parcel: found by the parcel number on the address's other records. nearby: another address on the street, not this one",
    ),
  recordUrl,
});
export type ZoningRecord = z.infer<typeof zoningRecordSchema>;

export const permitRecordSchema = z.object({
  id: z.string(),
  type: z.string(),
  issued: day,
  declaredValue: z
    .number()
    .nullable()
    .describe("Dollars, as the applicant declared; can cover several permits"),
  recordUrl,
});
export type PermitRecord = z.infer<typeof permitRecordSchema>;

export const licenseRecordSchema = z.object({
  id: z.string(),
  type: z.string(),
  names: z
    .array(z.string())
    .describe(
      "Business names on the license; empty when the name may be a person's",
    ),
  address: z.string(),
  issued: day,
  expires: day.describe(
    "The expiry date on the record. The city does not publish renewals here, so neither a past nor a future date says whether it is licensed today",
  ),
  recordUrl,
});
export type LicenseRecord = z.infer<typeof licenseRecordSchema>;

export const approvalRecordSchema = z.object({
  id: z.string(),
  review: z.string(),
  result: z.string(),
  decided: day,
  recordUrl,
});
export type ApprovalRecord = z.infer<typeof approvalRecordSchema>;

const page = <Row extends z.ZodType>(row: Row) =>
  z
    .object({
      total: z.number().int().describe("Records read, newest first"),
      more: z.boolean().describe("true: the city holds more than were read"),
      rows: z.array(row),
    })
    .nullable()
    .describe("null: this source did not answer");

export const addressRecordsSchema = z.object({
  asked: z.string(),
  status: z.enum([
    "matched",
    "several",
    "not_found",
    "outside_city",
    "needs_number",
    "needs_street",
    "unavailable",
  ]),
  address: z
    .string()
    .nullable()
    .describe("The address as the city writes it, when one matched"),
  candidates: z
    .array(z.string())
    .describe("Addresses that could be meant; ask which one"),
  message: z.string(),
  zoning: z.array(zoningRecordSchema).nullable(),
  permits: page(permitRecordSchema),
  licenses: page(licenseRecordSchema),
  approvals: page(approvalRecordSchema),
});
export type AddressRecords = z.infer<typeof addressRecordsSchema>;

export const tradeRecordsSchema = z.object({
  asked: z.string(),
  status: z.enum(["matched", "not_found", "unavailable"]),
  message: z.string(),
  types: z.array(z.string()).describe("City license types that matched"),
  total: z
    .number()
    .int()
    .describe("Licenses of those types on the city's list, expired included"),
  namesWithheld: z
    .number()
    .int()
    .describe(
      "Of the newest read, licenses left out because the name on them may be a person's",
    ),
  rows: z.array(licenseRecordSchema),
  allTypes: z
    .array(z.string())
    .describe("Every license type, when none matched"),
});
export type TradeRecords = z.infer<typeof tradeRecordsSchema>;

export const cityRecordsSchema = z.object({
  coverage: z.object({
    area: z.literal("City of Buffalo"),
    sources: z.array(recordSourceSchema),
    cityOffice: z.url().describe("Who decides: permits, zoning and licenses"),
    page: z.url(),
    license: z.string(),
    note: z.string(),
  }),
  address: addressRecordsSchema.nullable(),
  trade: tradeRecordsSchema.nullable(),
});
export type CityRecords = z.infer<typeof cityRecordsSchema>;
