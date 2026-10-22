import { createHmac, randomBytes } from "node:crypto";

import {
  InternshipOfferRecordSchema,
  publicOffer,
  type InternshipOfferRecord,
  type OfferStatus,
  type PublicInternshipOffer,
} from "./schema";

/** The Firestore surface the store needs; injected so tests never touch a database. */
export interface InternshipOfferDatabase {
  add: (record: InternshipOfferRecord) => Promise<string>;
  listByStatus: (
    status: OfferStatus,
    limit: number,
  ) => Promise<Array<{ id: string; data: unknown }>>;
  get: (id: string) => Promise<{ data: unknown } | null>;
  decide: (id: string, status: OfferStatus, decidedAt: string) => Promise<void>;
}

export const OFFER_READ_LIMIT = 500;

let processSalt: string | null = null;

/**
 * The key for submitter hashes. `JOB_REPORT_IP_SALT` is shared with job
 * reports so one deploy secret covers both; without it each process uses its
 * own random key, so a hash never reveals an address.
 */
export function offerSalt(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  const configured = env["JOB_REPORT_IP_SALT"]?.trim();
  if (configured) {
    return configured;
  }
  processSalt ??= randomBytes(32).toString("base64url");
  return processSalt;
}

export function hashSubmitter(identifier: string, salt: string): string {
  return createHmac("sha256", salt)
    .update(`internship-offer:${identifier}`)
    .digest("hex");
}

function parsed(rows: Array<{ id: string; data: unknown }>) {
  return rows.flatMap(({ id, data }) => {
    const record = InternshipOfferRecordSchema.safeParse(data);
    return record.success ? [{ ...record.data, id }] : [];
  });
}

/** An offer stays public until its apply-by date passes. */
function stillOpen(offer: PublicInternshipOffer, today: string): boolean {
  return offer.applyBy === null || offer.applyBy >= today;
}

export function createInternshipOfferStore(database: InternshipOfferDatabase) {
  return {
    async save(record: InternshipOfferRecord): Promise<string> {
      return database.add(InternshipOfferRecordSchema.parse(record));
    },
    /** Offers with one status, newest first, skipping malformed documents. */
    async list(
      status: OfferStatus,
    ): Promise<Array<InternshipOfferRecord & { id: string }>> {
      const rows = await database.listByStatus(status, OFFER_READ_LIMIT);
      return parsed(rows).sort((left, right) =>
        right.createdAt.localeCompare(left.createdAt),
      );
    },
    /** Approved offers whose apply-by date has not passed, newest approval first. */
    async listPublic(now: Date): Promise<PublicInternshipOffer[]> {
      const today = now.toISOString().slice(0, 10);
      const rows = await database.listByStatus("approved", OFFER_READ_LIMIT);
      return parsed(rows)
        .flatMap((offer) => {
          const view = publicOffer(offer);
          return view && stillOpen(view, today) ? [view] : [];
        })
        .sort((left, right) => right.approvedAt.localeCompare(left.approvedAt));
    },
    /** Record a review decision. Returns false when the offer does not exist. */
    async decide(
      id: string,
      status: Exclude<OfferStatus, "pending">,
      now: Date,
    ): Promise<boolean> {
      const found = await database.get(id);
      if (
        !found ||
        !InternshipOfferRecordSchema.safeParse(found.data).success
      ) {
        return false;
      }
      await database.decide(id, status, now.toISOString());
      return true;
    },
  };
}

export type InternshipOfferStore = ReturnType<
  typeof createInternshipOfferStore
>;
