import type { FirstSeenEntries } from "@/changes/firstSeen";
import { CREDENTIALS, type Credential } from "@/jobs/credentials";
import { skillTags } from "@/jobs/facts";
import {
  applicationUrl,
  collectionSlug,
  employerName,
  jobPath,
  publicLocationName,
} from "@/jobs/publicIndex";
import type { JobPay, PublishedJob } from "@/jobs/schema";
import { isItSupportTitle, traineeReadyCredentials } from "@/jobs/traineeReady";

export interface EntryLevelItOpening {
  readonly id: string;
  readonly title: string;
  readonly employer: string;
  readonly employerPath: string;
  readonly location: string;
  /** Disclosed pay, from the hiring system or the posting text. */
  readonly pay: JobPay | null;
  /** The source's posting date, else the first refresh that saw the job. */
  readonly listedAt: {
    readonly date: string;
    readonly basis: "posted" | "first-seen";
  } | null;
  readonly detailPath: string;
  /** The employer's own listing. */
  readonly applicationUrl: string | null;
  readonly credentials: readonly Credential[];
  /** Why it is listed: the credential skills it names, and whether its title is IT support. */
  readonly matchedSkills: readonly string[];
  readonly supportTitle: boolean;
}

export interface EntryLevelItEmployer {
  readonly employer: string;
  readonly employerPath: string;
  readonly openings: readonly EntryLevelItOpening[];
  /** One range per pay period the openings disclose. */
  readonly payRanges: readonly JobPay[];
}

export interface EntryLevelItJobs {
  readonly credential: Credential | null;
  readonly openings: readonly EntryLevelItOpening[];
  readonly employers: readonly EntryLevelItEmployer[];
  /** Trainee-ready openings per credential, before the credential filter. */
  readonly credentialCounts: ReadonlyMap<string, number>;
  readonly total: number;
}

function opening(
  job: PublishedJob,
  credentials: readonly Credential[],
  firstSeen: FirstSeenEntries,
): EntryLevelItOpening {
  const employer = employerName(job);
  const id = job.id ?? jobPath(job);
  const firstSeenAt = firstSeen[id]?.firstSeenAt;
  return {
    id,
    title: job.title ?? "Untitled opening",
    employer,
    employerPath: `/jobs/employer/${collectionSlug(employer)}`,
    location: publicLocationName(job),
    pay: job.facts.pay?.value ?? null,
    listedAt: job.postedAt
      ? { date: job.postedAt, basis: "posted" }
      : firstSeenAt
        ? { date: firstSeenAt, basis: "first-seen" }
        : null,
    detailPath: jobPath(job),
    applicationUrl: applicationUrl(job),
    credentials,
    matchedSkills: skillTags(job).filter((tag) =>
      credentials.some(({ skills }) => skills.includes(tag)),
    ),
    supportTitle: isItSupportTitle(job.title),
  };
}

function payRanges(openings: readonly EntryLevelItOpening[]): JobPay[] {
  const byPeriod = new Map<string, { pay: JobPay; amounts: number[] }>();
  for (const { pay } of openings) {
    if (!pay) {
      continue;
    }
    const amounts = [pay.min, pay.max].filter(
      (amount): amount is number => amount !== null,
    );
    const key = `${pay.period}:${pay.currency}`;
    const current = byPeriod.get(key);
    if (current) {
      current.amounts.push(...amounts);
    } else {
      byPeriod.set(key, { pay, amounts });
    }
  }
  return [...byPeriod.values()].map(({ pay, amounts }) => ({
    ...pay,
    min: Math.min(...amounts),
    max: Math.max(...amounts),
  }));
}

function employers(
  openings: readonly EntryLevelItOpening[],
): EntryLevelItEmployer[] {
  const groups = new Map<string, EntryLevelItOpening[]>();
  for (const item of openings) {
    groups.set(item.employerPath, [
      ...(groups.get(item.employerPath) ?? []),
      item,
    ]);
  }
  return [...groups.values()]
    .map((group) => ({
      employer: group[0]!.employer,
      employerPath: group[0]!.employerPath,
      openings: group,
      payRanges: payRanges(group),
    }))
    .sort(
      (left, right) =>
        right.openings.length - left.openings.length ||
        left.employer.localeCompare(right.employer),
    );
}

/**
 * Trainee-ready openings, newest first, and the employers hiring for them.
 * `credential` narrows both lists; the per-credential counts ignore it.
 */
export function getEntryLevelItJobs(
  jobs: readonly PublishedJob[],
  firstSeen: FirstSeenEntries,
  credential: Credential | null = null,
): EntryLevelItJobs {
  const ready = jobs.flatMap((job) => {
    const credentials = traineeReadyCredentials(job);
    return credentials.length ? [opening(job, credentials, firstSeen)] : [];
  });
  const openings = ready
    .filter(
      (item) =>
        !credential ||
        item.credentials.some(({ slug }) => slug === credential.slug),
    )
    .sort(
      (left, right) =>
        (right.listedAt?.date ?? "").localeCompare(left.listedAt?.date ?? "") ||
        left.employer.localeCompare(right.employer) ||
        left.title.localeCompare(right.title),
    );
  return {
    credential,
    openings,
    employers: employers(openings),
    credentialCounts: new Map(
      CREDENTIALS.map(({ slug }) => [
        slug,
        ready.filter((item) =>
          item.credentials.some((fit) => fit.slug === slug),
        ).length,
      ]),
    ),
    total: ready.length,
  };
}

const MONEY = {
  hour: new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }),
  other: new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }),
};

/** "$27.89–$30.29 an hour", "$74,193 a year". */
export function formatPay(pay: JobPay): string {
  const money = (value: number) =>
    pay.currency === "USD"
      ? (pay.period === "hour" ? MONEY.hour : MONEY.other).format(value)
      : `${value.toLocaleString("en-US")} ${pay.currency}`;
  const amount =
    pay.min !== null && pay.max !== null && pay.min !== pay.max
      ? `${money(pay.min)}–${money(pay.max)}`
      : money((pay.min ?? pay.max)!);
  return `${amount} a${pay.period === "hour" ? "n" : ""} ${pay.period}`;
}
