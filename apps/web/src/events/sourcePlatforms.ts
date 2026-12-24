/** Event platforms whose calendars link events across several hosts. */
const PLATFORMS = {
  luma: {
    domains: ["lu.ma", "luma.com"],
    hosts: ["api.lu.ma", "luma.com", "lu.ma"],
  },
  meetup: {
    domains: ["meetup.com"],
    hosts: ["www.meetup.com", "meetup.com"],
  },
} as const;

export type EventPlatform = keyof typeof PLATFORMS;

/** Every host a platform's feed and its event links may use. */
export const LUMA_HOSTS = PLATFORMS.luma.hosts;
export const MEETUP_HOSTS = PLATFORMS.meetup.hosts;

/** The platform a host belongs to, any subdomain included. */
export function platformOf(host: string): EventPlatform | null {
  const on = (platform: EventPlatform) =>
    PLATFORMS[platform].domains.some(
      (domain) => host === domain || host.endsWith(`.${domain}`),
    );
  return on("luma") ? "luma" : on("meetup") ? "meetup" : null;
}

interface HostedFeed {
  readonly allowedHosts: readonly string[];
}

export function isOnPlatform(
  feed: HostedFeed,
  platform: EventPlatform,
): boolean {
  return feed.allowedHosts.some((host) => platformOf(host) === platform);
}

export function hostAllowed(url: string, feed: HostedFeed): boolean {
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
