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
  value?: string;
  children?: HastNode[];
}

function isBlank(node: HastNode): boolean {
  return node.children
    ? node.children.every(isBlank)
    : node.type === "text" && !node.value?.trim();
}

/**
 * A posting's images (logos, banners, tracking pixels) sit on the employer's
 * own host and mostly load broken here, so they go, with any paragraph or
 * link that held nothing else.
 */
function dropImages(node: HastNode): void {
  if (!node.children) {
    return;
  }
  node.children = node.children.filter((child) => {
    if (child.tagName === "img") {
      return false;
    }
    dropImages(child);
    return !(
      (child.tagName === "p" || child.tagName === "a") &&
      isBlank(child)
    );
  });
}

/**
 * The page's "Full description" is an h3, so the posting's headings sit below
 * it. Each heading level the posting uses takes the next level down in order,
 * starting at h4, so a posting written with h3 and h5 reads h4 then h5 and no
 * level is skipped.
 */
function levelOf(node: HastNode): number | null {
  const level = /^h([1-6])$/u.exec(node.tagName ?? "")?.[1];
  return level ? Number(level) : null;
}

function collectLevels(node: HastNode, levels: Set<number>): void {
  const level = levelOf(node);
  if (level) {
    levels.add(level);
  }
  node.children?.forEach((child) => collectLevels(child, levels));
}

function demoteHeadings(tree: HastNode): void {
  const levels = new Set<number>();
  collectLevels(tree, levels);
  const order = [...levels].sort((a, b) => a - b);
  const rename = (node: HastNode): void => {
    const level = levelOf(node);
    if (level) {
      node.tagName = `h${Math.min(4 + order.indexOf(level), 6)}`;
    }
    node.children?.forEach(rename);
  };
  rename(tree);
}

// remark-rehype drops raw HTML unless told otherwise, so source markup that
// survived conversion never reaches the page. It does not vet link schemes,
// so javascript:/data: hrefs and srcs are stripped before stringifying.
const markdownToHtml = unified()
  .use(remarkParse)
  .use(remarkRehype)
  .use(() => dropImages)
  .use(() => demoteHeadings)
  .use(() => stripUnsafeHastUrls)
  .use(rehypeStringify);

// Two bold runs with nothing between them ("**Overview****:**", from
// "<b>Overview</b><b>:</b>") are one run; Markdown shows the second as "**:**".
export function descriptionHtml(markdown: string): string {
  return String(
    markdownToHtml.processSync(markdown.replace(/(?<=\S)\*{4}(?=\S)/gu, "")),
  );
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
