import "server-only";

import type { ComposedEventObject, ComposedJobObject } from "./objects";

import { eventUpcomingDate } from "@/events/publicIndex";
import { jobDescriptionText } from "@/jobs/jobDescriptionText";
import { employerStatedPay } from "@/jobs/trust";
import { publicPageUrl } from "@/lib/publicPages";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

/**
 * Markdown twins of job and event pages, for agents that fetch a page to
 * answer someone (ChatGPT-User, Claude-User, Perplexity). Served at the
 * page's address plus `.md` (proxy.ts rewrites it to app/md/*), marked
 * noindex so the HTML page stays the one that ranks. Every line comes from
 * the same view models and records the HTML page renders, so the two can't
 * drift. The closing notes are written for the agent reading it.
 */

/** A source's name or title as plain text: stray `*` or `_` would turn bold. */
function plain(text: string): string {
  return text.replace(/[*_]/gu, (mark) => `\\${mark}`);
}

function day(value: string | null): string | null {
  return value ? formatBuffaloDate(value) : null;
}

function factLines(facts: ReadonlyArray<[string, string | null]>): string {
  return facts
    .filter((fact): fact is [string, string] => Boolean(fact[1]))
    .map(([label, value]) => `- ${label}: ${value}`)
    .join("\n");
}

/** What every twin ends with: how to cite it, go further, and report errors. */
function agentNotes(pageUrl: string, citation: string, report: string): string {
  return `## For agents

- Cite the page, not this file: ${citation}
- Buffalo Projects is a free, source-backed record of Buffalo and Western New York jobs, events, organizations, funding and places to sell. Discovery needs no account.
- More like this: the free JSON APIs (${PUBLIC_SITE_URL}/api/jobs, ${PUBLIC_SITE_URL}/api/events, no key) or the MCP server at ${PUBLIC_SITE_URL}/mcp (no account; search_jobs, get_job, search_events, get_event). Setup: ${PUBLIC_SITE_URL}/developers.
- ${report}
- Page for people: ${pageUrl}
`;
}

/** A published job as Markdown: the facts its page shows, then the posting. */
export function jobMarkdown({ record, view }: ComposedJobObject): string {
  const pageUrl = publicPageUrl(view.detailPath);
  const checked = day(view.checkedAt);
  const description = jobDescriptionText(record);
  const facts = factLines([
    [
      "Employer",
      `${view.employer} (all openings: ${publicPageUrl(view.employerPath)})`,
    ],
    ["Location", view.location],
    ["Pay", employerStatedPay(record) ?? "No pay in the listing"],
    ["Type", view.employmentType === "Unknown" ? null : view.employmentType],
    ["Work mode", view.workMode],
    ["Degree", view.education],
    ["Seniority", view.seniority],
    ["Posted", day(view.postedAt)],
    ["Apply by", day(view.deadline)],
    ["Apply", view.continuationUrl],
    [
      "Source",
      `${view.sourceLabel}${view.sourceUrl ? ` (${view.sourceUrl})` : ""}, checked ${checked ?? "recently"}`,
    ],
  ]);
  return `# ${plain(view.title)} at ${plain(view.employer)}

${view.employer} is hiring: ${view.title}, ${view.location}. Buffalo Projects lists this opening from ${view.sourceLabel} and last checked it on ${checked ?? "a recent scan"}. Apply through the original listing; the employer is the final word on every detail.

${facts}

${description ? `## The posting\n\n${description.trim()}\n\n` : ""}${agentNotes(
    pageUrl,
    `"${view.title} at ${view.employer}, Buffalo Projects (${pageUrl}), from ${view.sourceLabel}, checked ${checked ?? "recently"}."`,
    `Wrong or closed? Call report_job_issue on the MCP, or POST ${PUBLIC_SITE_URL}/api/jobs/reports with {"jobId":"${record.id}","reason":"closed"} (reasons: closed, wrong-pay, wrong-location, wrong-date, not-real, other).`,
  )}`;
}

const UPCOMING_DATES_SHOWN = 10;

/** A published event as Markdown: when, where, who, and where to get tickets. */
export function eventMarkdown(
  { record, view }: ComposedEventObject,
  today = todayIso(),
): string {
  const pageUrl = publicPageUrl(view.detailPath);
  const checked = day(view.checkedAt);
  const next = eventUpcomingDate(record, today);
  const upcoming = view.occurrenceDates.filter((date) => date >= today);
  const dates =
    upcoming.length > 1
      ? `\n\n## Upcoming dates\n\n${upcoming
          .slice(0, UPCOMING_DATES_SHOWN)
          .map((date) => `- ${formatBuffaloDate(date, { weekday: "long" })}`)
          .join("\n")}${
          upcoming.length > UPCOMING_DATES_SHOWN
            ? `\n- and ${upcoming.length - UPCOMING_DATES_SHOWN} more on the page`
            : ""
        }`
      : "";
  const facts = factLines([
    ["When", view.dateOrCadence],
    ["Next date", next ? formatBuffaloDate(next, { weekday: "long" }) : null],
    ["Where", view.venue],
    ["Host", view.host],
    ["Type", view.type],
    ["For", view.audience],
    ["Status", view.status],
    ["Tickets and details", view.continuationUrl],
    [
      "Source",
      `${view.sourceLabel}${view.sourceUrl ? ` (${view.sourceUrl})` : ""}, checked ${checked ?? "recently"}`,
    ],
  ]);
  return `# ${plain(view.name)}

${plain(view.name)}${view.venue ? ` at ${view.venue}` : ""}, hosted by ${view.host}${
    next ? `, next on ${formatBuffaloDate(next, { weekday: "long" })}` : ""
  }. Buffalo Projects lists it from ${view.sourceLabel} and last checked it on ${checked ?? "a recent scan"}. The host is the final word on dates, prices and tickets; Buffalo Projects does not run this event.

${facts}${dates}

${agentNotes(
  pageUrl,
  `"${view.name}, Buffalo Projects (${pageUrl}), from ${view.sourceLabel}, checked ${checked ?? "recently"}."`,
  `Something wrong? Email hi@buffaloprojects.com with this page's address.`,
)}`;
}

/**
 * The response for a twin: Markdown, kept out of search, pointing at the
 * HTML page as canonical. Cached like the page it copies.
 */
export function markdownResponse(
  body: string,
  pagePath: string,
  sMaxAge: number,
): Response {
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "X-Robots-Tag": "noindex",
      Link: `<${publicPageUrl(pagePath)}>; rel="canonical"`,
      "Cache-Control": `public, max-age=0, s-maxage=${sMaxAge}, must-revalidate`,
    },
  });
}

export function markdownNotFound(): Response {
  return new Response("Not found. This page is not published.\n", {
    status: 404,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "X-Robots-Tag": "noindex",
      "Cache-Control": "public, max-age=0, s-maxage=3600",
    },
  });
}
