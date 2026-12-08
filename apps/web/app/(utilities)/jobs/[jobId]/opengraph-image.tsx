import { findComposedJob } from "@/composition/runtime";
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

/** The job as its link preview: title, employer, and only the pay it posted. */
export default async function JobCard({
  params,
}: {
  params: Promise<{ jobId: string }>;
}) {
  const [, { jobId }] = await Promise.all([ensureOrganizationRecord(), params]);
  const composed = findComposedJob(jobId);
  if (!composed) {
    return shareCardImage({ kind: "Jobs", title: "Jobs in Buffalo and WNY" });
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
  });
}
