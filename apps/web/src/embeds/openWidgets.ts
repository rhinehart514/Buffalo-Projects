import { eventUpcomingDate } from "@/events/publicIndex";
import type { PublishedEvent } from "@/events/schema";
import { eventTimeLabel, type EventTopic } from "@/events/topics";
import { eventDayLabel } from "@/events/venuePhoto";
import {
  FUNDING_PATH,
  fundingProgramPath,
  listOpenFunding,
} from "@/funding/catalog";
import { FUNDING_KIND_LABELS, type FundingProgram } from "@/funding/contracts";
import { eventPath, organizationPath } from "@/lib/pagePaths";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import type { OpenRolesRead } from "@/organizations/openRolesRead";
import { escapeHtml } from "@/services/emailHtml";
import { DAY_MS } from "@/time/duration";
import { FOUNDATIONS } from "@/tokens/foundations";

/**
 * Widgets any website may frame: open startup funding, upcoming events for
 * one topic, and one Organization's open jobs. They show only what /funding,
 * /events and the Organization's page already publish, so
 * `frame-ancestors *`. No script runs, nothing is read from the host page,
 * and every row links back to its Buffalo Projects page with `?via=`.
 */

export const OPEN_WIDGET_PATHS = {
  funding: "/embed/funding",
  events: "/embed/events",
  jobs: "/embed/jobs",
} as const;

/** Rows a widget lists by default, and the most a host may ask for. */
export const WIDGET_DEFAULT_ROWS = 8;
const WIDGET_MAX_ROWS = 30;

const VIA_PATTERN = /^[a-z0-9][a-z0-9-]{0,39}$/u;

/** The host's own `?via=` slug, so its readers are credited to it; else "embed". */
export function widgetVia(url: URL): string {
  const via = url.searchParams.get("via")?.trim().toLowerCase();
  return via && VIA_PATTERN.test(via) ? via : "embed";
}

/** `?rows=` clamped to 1..30; anything else is the default. */
export function widgetRows(url: URL): number {
  const rows = Number.parseInt(url.searchParams.get("rows") ?? "", 10);
  return Number.isInteger(rows) && rows > 0
    ? Math.min(rows, WIDGET_MAX_ROWS)
    : WIDGET_DEFAULT_ROWS;
}

function tracked(path: string, via: string): string {
  const url = new URL(path, PUBLIC_SITE_URL);
  url.searchParams.set("via", via);
  return url.toString();
}

export const OPEN_WIDGET_CSP = [
  "default-src 'none'",
  "base-uri 'none'",
  "object-src 'none'",
  "script-src 'none'",
  "style-src 'unsafe-inline'",
  "img-src 'none'",
  "font-src 'none'",
  "connect-src 'none'",
  "form-action 'none'",
  "frame-ancestors *",
].join("; ");

export function openWidgetResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: {
      "Content-Security-Policy": OPEN_WIDGET_CSP,
      "Content-Type": "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      // A framed copy is not a page of ours to index; the page it links to is.
      "X-Robots-Tag": "noindex",
      "Cache-Control": "public, max-age=300, s-maxage=300",
    },
  });
}

/** Inline, since the framed page loads no stylesheet; values come from the foundations mirror. */
const F = FOUNDATIONS;
const STYLE = `
:root{color-scheme:light;--ink:${F.ink};--ink-2:${F.ink2};--ink-3:${F.ink3};--line:${F.line};--line-strong:${F.lineStrong};--link:${F.link};--brand:${F.brand};--hover:${F.hover};--warn-ink:${F.warnInk};--card:${F.card}}
*{box-sizing:border-box}
html,body{margin:0;background:transparent;color:var(--ink);font:15px/1.5 "Geist",system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
.w{box-sizing:border-box;display:flex;flex-direction:column;max-height:100vh;border:1px solid var(--line-strong);border-radius:10px;overflow:hidden;background:var(--card)}
header{flex:none;padding:14px 16px 12px;border-bottom:1px solid var(--line);border-top:3px solid var(--brand)}
h1{margin:0;font:500 15px/1.3 "Cal Sans",system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:-.005em}
.sub{margin:2px 0 0;color:var(--ink-2);font-size:12px;line-height:1.35}
ol{flex:1 1 auto;min-height:0;overflow-y:auto;margin:0;padding:0;list-style:none}
li{border-bottom:1px solid var(--line)}
li a{display:block;padding:10px 16px;color:inherit;text-decoration:none}
li a:hover,li a:focus-visible{background:var(--hover);outline:none}
.name{display:block;font-weight:500;color:var(--ink);overflow-wrap:anywhere}
li a:hover .name{color:var(--link)}
.meta{display:flex;flex-wrap:wrap;gap:2px 10px;margin-top:2px;color:var(--ink-2);font-size:12px;line-height:1.35}
.when{color:var(--ink);font-family:ui-monospace,"Geist Mono",SFMono-Regular,Menlo,monospace;font-size:11.5px}
.soon{color:var(--warn-ink)}
.empty{padding:16px;color:var(--ink-2);font-size:13px}
footer{flex:none;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:10px 16px;font-size:12px;color:var(--ink-3)}
footer a{color:var(--link);text-decoration:none;font-weight:500}
footer a:hover{text-decoration:underline}
.via{color:var(--ink-2)}
.via a{color:var(--ink);font-weight:500}
`;

interface WidgetRow {
  href: string;
  name: string;
  when: string;
  soon: boolean;
  details: string[];
}

interface WidgetView {
  title: string;
  subtitle: string;
  rows: WidgetRow[];
  empty: string;
  allHref: string;
  allLabel: string;
  via: string;
}

function renderWidget(view: WidgetView): string {
  const rows = view.rows.length
    ? `<ol>${view.rows
        .map(
          (row) =>
            `<li><a href="${escapeHtml(row.href)}" target="_blank" rel="noopener"><span class="name">${escapeHtml(row.name)}</span><span class="meta"><span class="when${row.soon ? " soon" : ""}">${escapeHtml(row.when)}</span>${row.details
              .map((detail) => `<span>${escapeHtml(detail)}</span>`)
              .join("")}</span></a></li>`,
        )
        .join("")}</ol>`
    : `<p class="empty">${escapeHtml(view.empty)}</p>`;
  const home = tracked("/", view.via);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(view.title)} · Buffalo Projects</title><style>${STYLE}</style></head><body><div class="w"><header><h1>${escapeHtml(view.title)}</h1><p class="sub">${escapeHtml(view.subtitle)}</p></header>${rows}<footer><a href="${escapeHtml(view.allHref)}" target="_blank" rel="noopener">${escapeHtml(view.allLabel)}</a><span class="via">via <a href="${escapeHtml(home)}" target="_blank" rel="noopener">Buffalo Projects</a></span></footer></div></body></html>`;
}

function shortDay(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / DAY_MS,
  );
}

function fundingWhen(program: FundingProgram, today: string) {
  if (program.status === "deadline" && program.deadline) {
    return {
      when: `Apply by ${shortDay(program.deadline)}`,
      soon: daysBetween(today, program.deadline) <= 14,
    };
  }
  if (program.status === "upcoming" && program.opensAt) {
    return { when: `Opens ${shortDay(program.opensAt)}`, soon: false };
  }
  return { when: "Rolling", soon: false };
}

/** Open programs, soonest deadline first, as the /funding list orders them. */
export function renderFundingWidget(input: {
  today: string;
  via: string;
  rows: number;
  programs?: readonly FundingProgram[];
}): string {
  const programs = input.programs ?? listOpenFunding(input.today);
  const dated = programs.filter((program) => program.status !== "rolling");
  return renderWidget({
    title: "Startup funding open in Buffalo & WNY",
    subtitle: `${programs.length} open, ${dated.length} with a date. Quoted from each organizer's page.`,
    rows: programs.slice(0, input.rows).map((program) => ({
      href: tracked(fundingProgramPath(program.id), input.via),
      name: program.name,
      ...fundingWhen(program, input.today),
      details: [FUNDING_KIND_LABELS[program.kind], program.organizer.name],
    })),
    empty: "No programs are open right now.",
    allHref: tracked(FUNDING_PATH, input.via),
    allLabel: "See every open program",
    via: input.via,
  });
}

/** Upcoming events for one topic, each at its next date, soonest first. */
export function renderEventsWidget(input: {
  today: string;
  via: string;
  rows: number;
  topic: EventTopic | null;
  events: readonly PublishedEvent[];
}): string {
  const upcoming = input.events
    .filter((event) => !input.topic || input.topic.matches(event))
    .flatMap((event) => {
      const date = eventUpcomingDate(event, input.today);
      return date ? [{ event, date }] : [];
    })
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.event.name.localeCompare(b.event.name),
    );
  const heading = input.topic ? input.topic.searchTitle : "Events in Buffalo";
  const listPath = input.topic
    ? `/events/topic/${input.topic.slug}`
    : "/events";
  return renderWidget({
    title: heading,
    subtitle: `${upcoming.length} upcoming in Buffalo and Western New York. Each from its organizer's page.`,
    rows: upcoming.slice(0, input.rows).map(({ event, date }) => {
      const time = eventTimeLabel(event.dateOrCadence, date);
      const day = eventDayLabel(date, input.today);
      return {
        href: tracked(eventPath(event.id), input.via),
        name: event.name,
        when: time ? `${day}, ${time}` : day,
        soon: false,
        details: [event.venue, event.host].filter(
          (detail, index, all) => detail && all.indexOf(detail) === index,
        ),
      };
    }),
    empty: "Nothing is listed for the coming weeks yet.",
    allHref: tracked(listPath, input.via),
    allLabel: "See every upcoming event",
    via: input.via,
  });
}

function upFor({ days, floor }: OpenRolesRead["roles"][number]): string {
  if (days === null) {
    return "Open";
  }
  return days === 0
    ? "New today"
    : `Up ${days}${floor ? "+" : ""} ${days === 1 ? "day" : "days"}`;
}

/** One Organization's open jobs, in the order its page lists them. */
export function renderJobsWidget(input: {
  via: string;
  rows: number;
  openRoles: Pick<
    OpenRolesRead,
    "organizationName" | "organizationSlug" | "roles"
  >;
}): string {
  const { organizationName, organizationSlug, roles } = input.openRoles;
  return renderWidget({
    title: `Jobs at ${organizationName}`,
    subtitle: `${roles.length} open`,
    rows: roles.slice(0, input.rows).map((role) => ({
      href: tracked(role.href, input.via),
      name: role.title,
      when: upFor(role),
      soon: false,
      details: [role.pay, role.place].flatMap((detail) => detail || []),
    })),
    empty: "Nothing is open right now.",
    allHref: tracked(organizationPath(organizationSlug), input.via),
    allLabel: "See every open job",
    via: input.via,
  });
}

export function renderWidgetNotFound(message: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Buffalo Projects</title><style>${STYLE}</style></head><body><div class="w"><p class="empty">${escapeHtml(message)}</p></div></body></html>`;
}
