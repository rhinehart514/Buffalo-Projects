import type { JOB_SORTS } from "@buffalo/schema";
import { z } from "zod";

import { isJobEvidenceCurrent, isPostingActiveAtRead } from "./activeEvidence";
import {
  builderFit,
  factWorkMode,
  jobDeadline,
  jobDegree,
  jobSeniority,
  jobWorkMode,
} from "./facts";
import { normalizeCompensation } from "./normalize";
import { employerPayFact, employerPayField } from "./payFactAdmission";
import { roundToCents } from "./payPlausibility";
import type { PublicJob } from "./publicJobSchema";
import { jobPath } from "./publicPresentation";
import type {
  CompensationPeriod,
  CompensationProvenance,
  JobFacts,
  NormalizedJobPosting,
  PublishedJob,
} from "./schema";

/** How search results are ordered; both page by cursor. */
export { JOB_SORTS } from "@buffalo/schema";
export type JobSort = (typeof JOB_SORTS)[number];

export interface CursorKey {
  /** Accepted builder fit (0-1), or null when unknown. */
  fit: number | null;
  /** When Buffalo Projects first published the posting. */
  firstSeenAt: string;
  postedAt: string | null;
  tie: string;
}

export class InvalidCursorError extends Error {}

const CursorKeySchema = z.strictObject({
  fit: z.number().finite().nullable(),
  firstSeenAt: z.iso.datetime(),
  postedAt: z
    .string()
    .refine((value) => !Number.isNaN(new Date(value).getTime()))
    .nullable(),
  tie: z.string().min(1).max(512),
});

function isPublicUrl(value: string | null | undefined): value is string {
  return Boolean(value && /^https?:\/\//i.test(value));
}

function postingTie(posting: NormalizedJobPosting): string {
  return (
    posting.id ??
    [
      posting.sourceId,
      posting.externalId,
      posting.applicationUrl,
      posting.url,
      posting.title,
    ]
      .map((value) => value ?? "")
      .join("\u001f")
  );
}

export function postingCursorKey(
  posting: PublishedJob,
  firstSeenAt: string,
): CursorKey {
  const parsed = posting.postedAt ? new Date(posting.postedAt) : null;
  return {
    fit: builderFit(posting),
    firstSeenAt,
    postedAt:
      parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : null,
    tie: postingTie(posting),
  };
}

export function cursorDate(value: string | null): number | null {
  if (!value) {
    return null;
  }
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? null : timestamp;
}

/** Descending, with nulls last. */
function compareDescending(left: number | null, right: number | null): number {
  if (left === right) {
    return 0;
  }
  if (left === null) {
    return 1;
  }
  if (right === null) {
    return -1;
  }
  return right - left;
}

/**
 * Negative means the left posting appears first. "newest" orders by when
 * Buffalo Projects first published the posting, then posting date;
 * "builder-fit" orders by accepted builder fit first.
 */
export function compareCursorKeys(
  left: CursorKey,
  right: CursorKey,
  sort: JobSort,
): number {
  if (sort === "builder-fit") {
    const byFit = compareDescending(left.fit, right.fit);
    if (byFit !== 0) {
      return byFit;
    }
  }
  const byFirstSeen = compareDescending(
    cursorDate(left.firstSeenAt),
    cursorDate(right.firstSeenAt),
  );
  if (byFirstSeen !== 0) {
    return byFirstSeen;
  }
  const byDate = compareDescending(
    cursorDate(left.postedAt),
    cursorDate(right.postedAt),
  );
  if (byDate !== 0) {
    return byDate;
  }
  return left.tie < right.tie ? -1 : left.tie > right.tie ? 1 : 0;
}

/** Parses an opaque cursor; throws InvalidCursorError when it is malformed. */
export function decodeCursor(raw: string | null): CursorKey | null {
  if (raw === null) {
    return null;
  }
  if (raw.length === 0 || raw.length > 512) {
    throw new InvalidCursorError("cursor is invalid");
  }
  try {
    return CursorKeySchema.parse(
      JSON.parse(Buffer.from(raw, "base64url").toString("utf8")),
    );
  } catch {
    throw new InvalidCursorError("cursor is invalid");
  }
}

export function encodeCursor(key: CursorKey): string {
  return Buffer.from(JSON.stringify(key), "utf8").toString("base64url");
}

export function isPublishableActive(
  posting: NormalizedJobPosting & { checkedAt?: string },
  now: Date,
): boolean {
  return Boolean(
    posting.title?.trim() &&
    posting.sourceId.trim() &&
    posting.applicationUrl?.trim() &&
    isPublicUrl(posting.applicationUrl) &&
    isPostingActiveAtRead(posting, now) &&
    isJobEvidenceCurrent(posting.checkedAt, now),
  );
}

/**
 * Pay as published. A record written before normalize enforced it (a source
 * retained after a failed scan) can still carry unattributed numbers; those
 * are withheld here too, and annual figures are rounded to cents. When the
 * hiring system states no attributed amount, the quote-backed pay the
 * description states fills in; without it a client reading `compensation`
 * saw no pay on postings whose range lives only in the text.
 */
function publicCompensation(
  stated: NormalizedJobPosting["compensation"],
  pay: JobFacts["pay"],
) {
  const ownAmounts = (field: NormalizedJobPosting["compensation"]) =>
    // Numbers a collector could not attribute are never the employer's here.
    field?.provenance === "disclosed" ? employerPayField(field) : null;
  const own = ownAmounts(stated);
  const described =
    own?.min == null && own?.max == null
      ? employerPayFact({ compensation: null, facts: { pay } })
      : null;
  const compensation =
    described?.origin === "description"
      ? normalizeCompensation({
          original: stated?.original ?? null,
          ...described.value,
          provenance: "disclosed",
        })
      : stated;
  const provenance: CompensationProvenance =
    compensation?.provenance ?? "unknown";
  // An estimate, or commission, average or tip wording, keeps its words only,
  // so no client reads it as stated pay.
  const attributed = ownAmounts(compensation) !== null;
  const cents = (value: number | null | undefined) =>
    attributed && value != null ? roundToCents(value) : null;
  return {
    original: compensation?.original ?? null,
    currency: compensation?.currency ?? null,
    min: attributed ? (compensation?.min ?? null) : null,
    max: attributed ? (compensation?.max ?? null) : null,
    period: compensation?.period ?? ("unknown" as CompensationPeriod),
    provenance,
    annualMin: cents(compensation?.annualMin),
    annualMax: cents(compensation?.annualMax),
    annualization: attributed
      ? (compensation?.annualization ?? "not_available")
      : "not_available",
  };
}

function publicImage(posting: NormalizedJobPosting) {
  const image =
    posting.image.reviewState === "reviewed"
      ? posting.image
      : posting.source.image;
  if (image.reviewState !== "reviewed" || !isPublicUrl(image.url)) {
    return null;
  }
  return {
    url: image.url,
    sourceUrl: isPublicUrl(image.sourceUrl) ? image.sourceUrl : null,
    provenance: image.provenance,
    reviewState: "reviewed" as const,
  };
}

function publicLocation(posting: PublishedJob) {
  const { city, region, country } = posting.location;
  return {
    display:
      posting.organizationRecord?.location ??
      ([city, region, country]
        .filter((value): value is string => Boolean(value))
        .join(", ") ||
        null),
    city: city ?? null,
    region: region ?? null,
    country: country ?? null,
    workMode: factWorkMode(posting),
  };
}

/**
 * The filterable attributes with where each came from: "posting" (a
 * quote-backed fact or hiring-system field) or "classified" (a Jev decision
 * past its confidence gate). Null means neither says.
 */
function publicAttributes(posting: PublishedJob) {
  return {
    workMode: jobWorkMode(posting),
    degree: jobDegree(posting),
    seniority: jobSeniority(posting),
    builderFit: builderFit(posting),
  };
}

/** Fact values with the posting text that states each one. */
function publicFacts(posting: PublishedJob) {
  const { facts } = posting;
  return {
    pay: employerPayFact(posting),
    experience: facts.experience,
    workMode: facts.workMode,
    deadline: facts.deadline,
    skills: facts.skills.map(({ value, requirement }) => ({
      value,
      requirement,
    })),
    shifts: facts.shifts,
    hoursPerWeek: facts.hoursPerWeek,
    licenses: facts.licenses,
    entryLevel: facts.entryLevel,
    benefits: facts.benefits,
    signOnBonus: facts.signOnBonus,
  };
}

export function toPublicJob(
  posting: PublishedJob,
  firstSeenAt: string,
): PublicJob {
  const source = posting.source;
  const location = publicLocation(posting);
  return {
    id: posting.id,
    externalId: posting.externalId,
    sourceId: posting.sourceId,
    title: posting.title,
    employer: posting.employer,
    opportunityKind: posting.opportunityKind,
    sector: posting.sector,
    workMode: factWorkMode(posting),
    employmentType: posting.employmentType,
    sourceTier: posting.sourceTier,
    freshness: posting.freshness,
    checkedAt: posting.checkedAt,
    firstSeenAt,
    postedAt: posting.postedAt,
    deadline: jobDeadline(posting),
    url: isPublicUrl(posting.url) ? posting.url : null,
    sourceUrl: isPublicUrl(source.sourceUrl) ? source.sourceUrl : null,
    applicationUrl: posting.applicationUrl,
    pagePath: jobPath(posting),
    location,
    compensation: publicCompensation(posting.compensation, posting.facts.pay),
    facts: publicFacts(posting),
    attributes: publicAttributes(posting),
    image: publicImage(posting),
    organizationRecord: posting.organizationRecord
      ? {
          organizationName: posting.organizationRecord.organizationName,
          posted: posting.organizationRecord.posted,
          statedAt: posting.organizationRecord.statedAt,
          payStated: posting.organizationRecord.payStated,
          location: posting.organizationRecord.location,
          note: posting.organizationRecord.note,
          alsoListedAt: posting.organizationRecord.alsoListedAt,
          applyEmail: posting.organizationRecord.applyEmail,
          applyPhone: posting.organizationRecord.applyPhone,
        }
      : undefined,
    source: {
      id: posting.sourceId,
      sourceId: source.sourceId,
      organization: source.organization,
      sourceUrl: isPublicUrl(source.sourceUrl) ? source.sourceUrl : null,
      sourceTier: posting.sourceTier,
      sector: posting.sector,
      geography: location.display,
      platform: source.platform,
      sourceType: source.sourceType,
      careersUrl: isPublicUrl(source.careersUrl) ? source.careersUrl : null,
      verifiedAt: source.verifiedAt,
    },
  };
}
