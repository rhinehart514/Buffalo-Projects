import { z } from "zod";

import { FACT_WORK_MODES } from "../schema";
import { SCHOOL_YEARS } from "../schoolYears";
import { STUDY_AREA_SLUGS } from "../studyAreas";

/** Firestore collection. Server-owned: only the Admin SDK reads or writes it. */
export const INTERNSHIP_OFFERS_COLLECTION = "internshipOffers";

export const INTERNSHIP_SEASONS = [
  "spring",
  "summer",
  "fall",
  "year-round",
  "rolling",
] as const;
export const INTERNSHIP_PAY = ["paid", "stipend", "unpaid"] as const;
export const OFFER_STATUSES = ["pending", "approved", "declined"] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

export const OFFER_SUMMARY_MAX = 800;

const httpsUrl = (max: number) =>
  z
    .url({ protocol: /^https$/ })
    .max(max)
    .describe("An https address.");

const optionalText = (max: number) =>
  z
    .string()
    .max(max)
    .optional()
    .transform((value) => {
      const trimmed = value?.trim();
      return trimmed ? trimmed : null;
    });

/**
 * What a company may send. Everything but the contact is public once a person
 * at Buffalo Projects approves the offer; the contact is for that review and
 * is never published. `website` is a honeypot: people never see it.
 */
export const InternshipOfferInputSchema = z
  .object({
    company: z.string().trim().min(2).max(120),
    companySite: httpsUrl(300),
    contactName: z.string().trim().min(2).max(80),
    contactEmail: z.email().max(200),
    title: z.string().trim().min(3).max(140),
    area: z.enum(STUDY_AREA_SLUGS),
    years: z.array(z.enum(SCHOOL_YEARS)).min(1).max(SCHOOL_YEARS.length),
    season: z.enum(INTERNSHIP_SEASONS),
    startYear: z.number().int().min(2026).max(2030),
    pay: z.enum(INTERNSHIP_PAY),
    payDetail: optionalText(80),
    workMode: z.enum(FACT_WORK_MODES),
    location: z.string().trim().min(2).max(120),
    summary: z.string().trim().min(20).max(OFFER_SUMMARY_MAX),
    postingUrl: httpsUrl(500).optional().nullable().default(null),
    applyBy: z.iso.date().optional().nullable().default(null),
    consent: z.literal(true),
    website: z.string().max(500).optional().default(""),
  })
  .strict();
export type InternshipOfferInput = z.infer<typeof InternshipOfferInputSchema>;

/** One stored offer. `ipHash` is a keyed hash for abuse control, never the address. */
export const InternshipOfferRecordSchema = InternshipOfferInputSchema.omit({
  consent: true,
  website: true,
}).extend({
  payDetail: z.string().max(80).nullable(),
  status: z.enum(OFFER_STATUSES),
  createdAt: z.string().min(1),
  decidedAt: z.string().min(1).nullable(),
  ipHash: z.string().min(1),
});
export type InternshipOfferRecord = z.infer<typeof InternshipOfferRecordSchema>;

/** An offer as the admin review list shows it: contact included, no hash. */
export const AdminInternshipOfferSchema = InternshipOfferRecordSchema.omit({
  ipHash: true,
}).extend({ id: z.string().min(1) });
export type AdminInternshipOffer = z.infer<typeof AdminInternshipOfferSchema>;

/** An approved offer as students and the API see it: no contact, no review data. */
export const PublicInternshipOfferSchema = InternshipOfferRecordSchema.omit({
  contactName: true,
  contactEmail: true,
  ipHash: true,
  status: true,
  createdAt: true,
  decidedAt: true,
}).extend({
  id: z.string().min(1),
  approvedAt: z.string().min(1),
});
export type PublicInternshipOffer = z.infer<typeof PublicInternshipOfferSchema>;

export function publicOffer(
  offer: InternshipOfferRecord & { id: string },
): PublicInternshipOffer | null {
  if (offer.status !== "approved" || offer.decidedAt === null) {
    return null;
  }
  return {
    id: offer.id,
    company: offer.company,
    companySite: offer.companySite,
    title: offer.title,
    area: offer.area,
    years: offer.years,
    season: offer.season,
    startYear: offer.startYear,
    pay: offer.pay,
    payDetail: offer.payDetail,
    workMode: offer.workMode,
    location: offer.location,
    summary: offer.summary,
    postingUrl: offer.postingUrl,
    applyBy: offer.applyBy,
    approvedAt: offer.decidedAt,
  };
}

export const OfferDecisionSchema = z
  .object({
    id: z.string().regex(/^[A-Za-z0-9_-]{1,200}$/),
    decision: z.enum(["approve", "decline"]),
  })
  .strict();
