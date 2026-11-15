import type { PublishedJob } from "./schema";

/**
 * How an opening says what its Organization said. Wording lives here so every
 * surface (job page, map card, agent tools) says it the same way. Pay the
 * Organization stated is shown as its own statement, with the date it said it,
 * never as a source's figure.
 */

type WithOrganizationRecord = Pick<PublishedJob, "organizationRecord">;

/** "Pay, as Moog states it", or plain "Pay" when a source posted it. */
export function payLabel(job: WithOrganizationRecord): string {
  const record = job.organizationRecord;
  return record?.payStated
    ? `Pay, as ${record.organizationName} states it`
    : "Pay";
}

/** The pay with the day the Organization said it, when it is the Organization's own. */
export function payWithDate(
  job: WithOrganizationRecord,
  pay: string,
  formatDate: (value: string) => string,
): string {
  const record = job.organizationRecord;
  return record?.payStated
    ? `${pay} (stated ${formatDate(record.statedAt)})`
    : pay;
}

/** "Posted by Moog" for an opening the Organization's own team posted. */
export function postedByLine(job: WithOrganizationRecord): string | null {
  const record = job.organizationRecord;
  return record?.posted ? `Posted by ${record.organizationName}` : null;
}

/** The line the Organization put beside the opening, credited to it. */
export function organizationNote(job: WithOrganizationRecord): string | null {
  const record = job.organizationRecord;
  return record?.note ? `${record.organizationName}: ${record.note}` : null;
}
