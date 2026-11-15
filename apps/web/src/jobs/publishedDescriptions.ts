import "server-only";

import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

import { PUBLISHED_JOB_DESCRIPTIONS } from "./descriptionStore";
import { hasIndexableJobPage } from "./publicPresentation";
import type { PublishedJob } from "./schema";

import { stripUnsafeHastUrls } from "@/lib/safeLinkUrl";

interface HastNode {
  type: string;
  tagName?: string;
  children?: HastNode[];
}

/** The page's "Full description" is an h3, so the posting's headings sit below it. */
function demoteHeadings(node: HastNode): void {
  const level = /^h([1-6])$/u.exec(node.tagName ?? "")?.[1];
  if (level) {
    node.tagName = `h${Math.min(Number(level) + 3, 6)}`;
  }
  node.children?.forEach(demoteHeadings);
}

// remark-rehype drops raw HTML unless told otherwise, so source markup that
// survived conversion never reaches the page. It does not vet link schemes,
// so javascript:/data: hrefs and srcs are stripped before stringifying.
const markdownToHtml = unified()
  .use(remarkParse)
  .use(remarkRehype)
  .use(() => demoteHeadings)
  .use(() => stripUnsafeHastUrls)
  .use(rehypeStringify);

export function descriptionHtml(markdown: string): string {
  return String(markdownToHtml.processSync(markdown));
}

/** Whether the published job page may be indexed; see hasIndexableJobPage. */
export function isIndexableJobPage(job: PublishedJob): boolean {
  return hasIndexableJobPage(job, PUBLISHED_JOB_DESCRIPTIONS);
}

/** The posting's full text as safe HTML, or null when the source sent none. */
export function jobDescriptionHtml(
  jobId: string | null,
  job?: Pick<PublishedJob, "description" | "organizationRecord">,
): string | null {
  if (job?.organizationRecord?.posted && job.description) {
    return descriptionHtml(job.description);
  }
  const text = jobId ? PUBLISHED_JOB_DESCRIPTIONS.get(jobId) : undefined;
  return text ? descriptionHtml(text) : null;
}
