import { CREDENTIALS, type Credential } from "./credentials";
import { jobDegree, jobSeniority, skillTags } from "./facts";
import type { PublishedJob } from "./schema";

/** The most stated experience a first IT job can ask for. */
export const MAX_TRAINEE_EXPERIENCE_YEARS = 2;

const ENTRY_SENIORITY: ReadonlySet<string> = new Set(["intern", "entry"]);

/**
 * Titles that name help-desk, desktop, or systems support work outright.
 * "IT" is matched in capitals only; a support title without a computing
 * word ("Customer Support Technician") does not count. Systems and network
 * administrator titles are included because the seniority gate already
 * drops the senior ones.
 */
const SUPPORT_TITLE =
  /\b(?:help\s*desk|service\s+desk|desktop\s+(?:support|technician)|tech(?:nical)?\s+support|computer\s+(?:support|technician|repair)|pc\s+(?:support|technician)|end[\s-]user\s+(?:support|computing)|software\s+support|technology\s+(?:support|field\s+technician)|information\s+technology\s+(?:support|technician|specialist|assistant)|(?:systems?|network)\s+administrator|network\s+(?:technician|support)|noc\s+technician)\b/i;
const IT_SUPPORT_TITLE =
  /\bIT\s+(?:support|technician|specialist|assistant|help|field\s+technician|operations\s+technician|(?:service|user)\s+(?:desk|support))\b/i;
const CAPITAL_IT = /\bIT\b/;

/** True for a help-desk or desktop-support job title. */
export function isItSupportTitle(title: string | null): boolean {
  return Boolean(
    title &&
    (SUPPORT_TITLE.test(title) ||
      (CAPITAL_IT.test(title) && IT_SUPPORT_TITLE.test(title))),
  );
}

/** Whether a credential evidences this job: a shared skill tag, or a support title it accepts. */
export function credentialMatches(
  job: PublishedJob,
  credential: Credential,
): boolean {
  const tags = skillTags(job);
  return (
    credential.skills.some((skill) => tags.includes(skill)) ||
    (credential.acceptsSupportTitle && isItSupportTitle(job.title))
  );
}

/**
 * The entry gates, read from Jev's accepted classifications and the
 * description facts. An unstated value never excludes a job: most postings
 * state neither seniority nor degree, and a graduate should still see them.
 */
function isEntryLevel(job: PublishedJob): boolean {
  const seniority = jobSeniority(job)?.value;
  if (seniority !== undefined && !ENTRY_SENIORITY.has(seniority)) {
    return false;
  }
  if (jobDegree(job)?.value === "required") {
    return false;
  }
  const years = job.facts.experience?.value.minYears;
  return years === undefined || years <= MAX_TRAINEE_EXPERIENCE_YEARS;
}

/**
 * The credentials a trainee-ready job fits; empty when it is not trainee-ready.
 *
 * A job is trainee-ready when all of these hold:
 * 1. Seniority is intern, entry, or unstated. Mid, senior, lead, and
 *    executive are out.
 * 2. Degree is not required, preferred, or unstated. Required is out.
 * 3. Stated minimum experience is at most two years, or unstated.
 * 4. At least one credential matches: the job carries one of its skill tags,
 *    or it has a help-desk or desktop-support title and the credential is a
 *    broad IT-support program.
 */
export function traineeReadyCredentials(job: PublishedJob): Credential[] {
  if (!isEntryLevel(job)) {
    return [];
  }
  return CREDENTIALS.filter((credential) => credentialMatches(job, credential));
}

export function isTraineeReady(job: PublishedJob): boolean {
  return traineeReadyCredentials(job).length > 0;
}
