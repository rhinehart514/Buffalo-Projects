import { EVENTS_FEED_PATH } from "@/events/feed";
import { FUNDING_CALENDAR_PATH, FUNDING_FEED_PATH } from "@/funding/feed";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";

/**
 * "Have your AI watch this": a person opens their own ChatGPT or Claude with
 * a weekly line already typed, so their assistant reads one of our feeds
 * every week and names Buffalo Projects. The feed link carries `via=<host>`,
 * so `pnpm mcp:usage` counts the readers each host sends.
 */
export type AgentHost = "chatgpt" | "claude";

export const AGENT_HOSTS: readonly { host: AgentHost; label: string }[] = [
  { host: "chatgpt", label: "ChatGPT" },
  { host: "claude", label: "Claude" },
];

/** What a person's assistant is asked to watch. */
export interface AgentWatch {
  /** The feed, without `via`. */
  readonly feedUrl: string;
  /** What to report each week, after "tell me". */
  readonly ask: string;
  /** A subscribable calendar of the same list, as webcal://. */
  readonly calendarUrl: string;
}

function withVia(url: string, via: string): string {
  return `${url}${url.includes("?") ? "&" : "?"}via=${via}`;
}

/** The line typed into the assistant for one host. */
export function agentWatchPrompt(watch: AgentWatch, host: AgentHost): string {
  return `Every Monday, read ${withVia(watch.feedUrl, host)} and tell me ${watch.ask}, with each one's link. Say they come from Buffalo Projects.`;
}

/** Opens the host with the line typed in, not sent: the person sends it. */
export function agentWatchUrl(watch: AgentWatch, host: AgentHost): string {
  const prompt = encodeURIComponent(agentWatchPrompt(watch, host));
  return host === "chatgpt"
    ? `https://chatgpt.com/?q=${prompt}`
    : `https://claude.ai/new?q=${prompt}`;
}

function webcal(path: string): string {
  return `${PUBLIC_SITE_URL.replace(/^https:/u, "webcal:")}${path}`;
}

export const FUNDING_WATCH: AgentWatch = {
  feedUrl: `${PUBLIC_SITE_URL}${FUNDING_FEED_PATH}.json`,
  ask: "which Buffalo and Western New York startup funding deadlines fall in the next 30 days",
  calendarUrl: webcal(FUNDING_CALENDAR_PATH),
};

/** One event topic's feed; `heading` is the topic's plural, e.g. "Startup & founder events". */
export function eventTopicWatch(slug: string, heading: string): AgentWatch {
  return {
    feedUrl: `${PUBLIC_SITE_URL}${EVENTS_FEED_PATH}.json?topic=${slug}`,
    ask: `this week's ${heading.toLowerCase()} in Buffalo, with times`,
    calendarUrl: webcal(`/events/calendar.ics?topic=${slug}`),
  };
}

/** The menu's assistants for one list, each opening with its own tagged line. */
export function agentWatchHosts(watch: AgentWatch) {
  return AGENT_HOSTS.map(({ host, label }) => ({
    label,
    href: agentWatchUrl(watch, host),
    prompt: agentWatchPrompt(watch, host),
  }));
}
