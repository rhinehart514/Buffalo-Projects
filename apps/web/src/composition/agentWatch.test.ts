import { describe, expect, it } from "vitest";

import {
  FUNDING_WATCH,
  agentWatchHosts,
  agentWatchPrompt,
  agentWatchUrl,
  eventTopicWatch,
} from "./agentWatch";

describe("have your AI watch this", () => {
  it("tags the feed with the host, so each host's readers are counted", () => {
    expect(agentWatchPrompt(FUNDING_WATCH, "chatgpt")).toBe(
      "Every Monday, read https://buffaloprojects.com/funding/feed.json?via=chatgpt and tell me which Buffalo and Western New York startup funding deadlines fall in the next 30 days, with each one's link. Say they come from Buffalo Projects.",
    );
    const events = eventTopicWatch("startups", "Startup & founder events");
    expect(agentWatchPrompt(events, "claude")).toContain(
      "https://buffaloprojects.com/events/feed.json?topic=startups&via=claude",
    );
    expect(agentWatchPrompt(events, "claude")).toContain(
      "this week's startup & founder events in Buffalo",
    );
  });

  it("opens each host with the line typed in, encoded once", () => {
    const chatgpt = new URL(agentWatchUrl(FUNDING_WATCH, "chatgpt"));
    expect(chatgpt.origin).toBe("https://chatgpt.com");
    expect(chatgpt.searchParams.get("q")).toBe(
      agentWatchPrompt(FUNDING_WATCH, "chatgpt"),
    );
    const claude = new URL(agentWatchUrl(FUNDING_WATCH, "claude"));
    expect(`${claude.origin}${claude.pathname}`).toBe("https://claude.ai/new");
    expect(claude.searchParams.get("q")).toBe(
      agentWatchPrompt(FUNDING_WATCH, "claude"),
    );
  });

  it("subscribes the calendar with webcal and lists both hosts", () => {
    expect(FUNDING_WATCH.calendarUrl).toBe(
      "webcal://buffaloprojects.com/funding/calendar.ics",
    );
    expect(agentWatchHosts(FUNDING_WATCH).map((host) => host.label)).toEqual([
      "ChatGPT",
      "Claude",
    ]);
  });
});
