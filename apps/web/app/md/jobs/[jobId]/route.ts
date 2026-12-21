import {
  jobMarkdown,
  markdownNotFound,
  markdownResponse,
} from "@/composition/agentMarkdown";
import { findComposedJob } from "@/composition/objects";
import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";

/** /jobs/<slug>.md, rewritten here by proxy.ts: the job page as Markdown. */

export const revalidate = 86400;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ jobId: string }> },
): Promise<Response> {
  const [, { jobId }] = await Promise.all([ensureOrganizationRecord(), params]);
  const composed = findComposedJob(jobId);
  return composed
    ? markdownResponse(
        jobMarkdown(composed),
        composed.view.detailPath,
        revalidate,
      )
    : markdownNotFound();
}
