import type { EventFeed } from "./feeds";

export function hostAllowed(url: string, feed: EventFeed): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      feed.allowedHosts.includes(parsed.hostname)
    );
  } catch {
    return false;
  }
}

export function isMeetupFeed(feed: EventFeed): boolean {
  return feed.allowedHosts.some((host) => /(^|\.)meetup\.com$/.test(host));
}

export function isLumaFeed(feed: EventFeed): boolean {
  return feed.allowedHosts.some((host) =>
    /(^|\.)(lu\.ma|luma\.com)$/.test(host),
  );
}
