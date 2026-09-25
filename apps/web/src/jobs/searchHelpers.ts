import { isPostingActiveAtRead } from "./activeEvidence";
import { factWorkMode } from "./facts";
import type { PublicJob } from "./publicJobSchema";
import type {
  CompensationPeriod,
  CompensationProvenance,
  JobFacts,
  NormalizedJobPosting,
  PublishedJob,
} from "./schema";

export interface CursorKey {
  postedAt: string | null;
  tie: string;
}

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

export function postingCursorKey(posting: NormalizedJobPosting): CursorKey {
  const parsed = posting.postedAt ? new Date(posting.postedAt) : null;
  return {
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

export function encodeCursor(posting: NormalizedJobPosting): string {
  return Buffer.from(
    JSON.stringify(postingCursorKey(posting)),
    "utf8",
  ).toString("base64url");
}

export function isPublishableActive(
  posting: NormalizedJobPosting,
  now: Date,
): boolean {
  return Boolean(
    posting.title?.trim() &&
    posting.sourceId.trim() &&
    posting.applicationUrl?.trim() &&
    isPublicUrl(posting.applicationUrl) &&
    isPostingActiveAtRead(posting, now),
  );
}

function publicCompensation(
  compensation: NormalizedJobPosting["compensation"],
) {
  return {
    original: compensation?.original ?? null,
    currency: compensation?.currency ?? null,
    min: compensation?.min ?? null,
    max: compensation?.max ?? null,
    period: compensation?.period ?? ("unknown" as CompensationPeriod),
    provenance:
      compensation?.provenance ?? ("unknown" as CompensationProvenance),
    annualMin: compensation?.annualMin ?? null,
    annualMax: compensation?.annualMax ?? null,
    annualization: compensation?.annualization ?? "not_available",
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
      [city, region, country]
        .filter((value): value is string => Boolean(value))
        .join(", ") || null,
    city: city ?? null,
    region: region ?? null,
    country: country ?? null,
    workMode: factWorkMode(posting),
  };
}

/** Fact values with the posting text that states each one. */
function publicFacts(facts: JobFacts) {
  return {
    pay: facts.pay,
    degree: facts.degree,
    experience: facts.experience,
    workMode: facts.workMode,
    seniority: facts.seniority,
    skills: facts.skills.map((skill) => skill.value),
  };
}

export function toPublicJob(
  posting: PublishedJob,
  checkedAt: string,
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
    checkedAt,
    postedAt: posting.postedAt,
    deadline: posting.deadline,
    url: isPublicUrl(posting.url) ? posting.url : null,
    sourceUrl: isPublicUrl(source.sourceUrl) ? source.sourceUrl : null,
    applicationUrl: posting.applicationUrl,
    location,
    compensation: publicCompensation(posting.compensation),
    facts: publicFacts(posting.facts),
    image: publicImage(posting),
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
