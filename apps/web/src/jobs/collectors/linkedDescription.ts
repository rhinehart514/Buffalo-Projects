import {
  arrayValue,
  fetchJson,
  fetchTextWithStatus,
  hostPolicyForUrl,
  recordValue,
  stringField,
} from "./http";
import { parseJsonScriptPayloads } from "./jsonld";
import type { CollectorFetchOptions } from "./types";

const GREENHOUSE_HOSTS = new Set([
  "job-boards.greenhouse.io",
  "boards.greenhouse.io",
]);

const DAYFORCE_HOST = "jobs.dayforcehcm.com";

/** Greenhouse pages render in the browser; its public board API has the text. */
function greenhouseApiUrl(url: URL): string | null {
  const match = /^\/([^/]+)\/jobs\/(\d+)/u.exec(url.pathname);
  return match
    ? `https://boards-api.greenhouse.io/v1/boards/${match[1]}/jobs/${match[2]}?content=true`
    : null;
}

function jobPostingDescription(html: string): string | null {
  for (const payload of parseJsonScriptPayloads(html)) {
    const nodes = [
      payload,
      ...arrayValue(payload),
      ...arrayValue(recordValue(payload)?.["@graph"]),
    ];
    for (const node of nodes) {
      const record = recordValue(node);
      if (record?.["@type"] === "JobPosting") {
        return stringField(record, "description");
      }
    }
  }
  return null;
}

function parsedRecord(text: string) {
  try {
    return recordValue(JSON.parse(text));
  } catch {
    return null;
  }
}

/** Dayforce pages carry the posting in their Next.js page data, in three parts. */
function dayforceDescription(html: string): string | null {
  const data = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/u.exec(
    html,
  )?.[1];
  if (!data) {
    return null;
  }
  const pageData = parsedRecord(data);
  const content = recordValue(
    recordValue(
      recordValue(recordValue(pageData?.["props"])?.["pageProps"])?.["jobData"],
    )?.["jobPostingContent"],
  );
  const parts = [
    stringField(content, "jobDescriptionHeader"),
    stringField(content, "jobDescription"),
    stringField(content, "jobDescriptionFooter"),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join("\n") : null;
}

async function fetchPage(
  link: string,
  options: CollectorFetchOptions,
): Promise<string> {
  const page = await fetchTextWithStatus(link, {
    ...options,
    ...hostPolicyForUrl(link),
    headers: { Accept: "text/html", ...options.headers },
  });
  return page.text;
}

/**
 * The full posting from the hiring system a job board links to. Boards such
 * as 43North list the role but not its text. Null when the linked page has
 * no description this can read.
 */
export async function linkedPostingDescription(
  link: string,
  options: CollectorFetchOptions,
): Promise<string | null> {
  const url = new URL(link);
  if (GREENHOUSE_HOSTS.has(url.hostname)) {
    const api = greenhouseApiUrl(url);
    if (!api) {
      return null;
    }
    const job = await fetchJson<object>(api, {
      ...options,
      ...hostPolicyForUrl(api),
      headers: { Accept: "application/json", ...options.headers },
    });
    return stringField(recordValue(job), "content");
  }
  if (url.hostname === DAYFORCE_HOST) {
    return dayforceDescription(await fetchPage(link, options));
  }
  // Ashby and Lever always publish JobPosting JSON-LD; so do many employer
  // sites the board links to (Hypercare's applytojobs.ca, Peeva's
  // WordPress), which otherwise published without any description.
  return jobPostingDescription(await fetchPage(link, options));
}
