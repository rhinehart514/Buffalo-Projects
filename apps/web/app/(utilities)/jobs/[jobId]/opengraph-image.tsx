import { findComposedJob } from "@/composition/objects";
import { employerStatedPay } from "@/jobs/trust";
import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import {
  SHARE_CARD_SIZE,
  SHARE_CARD_TYPE,
  shareCardImage,
  shortCardDate,
} from "@/lib/shareCard";

export const runtime = "nodejs";
export const alt = "Job in Buffalo on Buffalo Projects";
export const size = SHARE_CARD_SIZE;
export const contentType = SHARE_CARD_TYPE;
// Rendered once per jobId and cached like the page beside it, not drawn
// again on every unfurl: each render is server time billed by the second.
export const revalidate = 86400;

/** Nothing is prebuilt; an empty list keeps the card cached (ISR) on demand. */
export function generateStaticParams(): Array<{ jobId: string }> {
  return [];
}

/** The job as its link preview: title, employer, and only the pay it posted. */
export default async function JobCard({
  params,
}: {
  params: Promise<{ jobId: string }>;
}) {
  const [, { jobId }] = await Promise.all([ensureOrganizationRecord(), params]);
  const composed = findComposedJob(jobId);
  if (!composed) {
    return shareCardImage({
      kind: "Jobs",
      title: "Jobs in Buffalo and WNY",
      // Not a day: the job may be posted, or its record readable, by then.
      cacheSeconds: 3600,
    });
  }
  const { view, record } = composed;
  // "Remote (from the posting)": the card keeps the value, not its basis.
  const workMode =
    view.workMode === "Not listed"
      ? null
      : view.workMode.replace(/\s*\((?:from the posting|classified)\)$/u, "");
  const place = view.city ?? view.location.replace(/, US$/u, "");
  return shareCardImage({
    kind: "Job",
    title: view.title,
    subtitle: view.employer,
    facts: [
      employerStatedPay(record),
      workMode,
      // "Remote (US)" says nothing "Remote" didn't.
      workMode && place.toLowerCase().startsWith(workMode.toLowerCase())
        ? null
        : place,
    ],
    footer: [
      record.checkedAt ? `Checked ${shortCardDate(record.checkedAt)}` : null,
      view.sourceLabel ? `from ${view.sourceLabel}` : null,
    ]
      .filter(Boolean)
      .join(" · "),
    cacheSeconds: revalidate,
  });
}
