const CAMPAIGN_PARAMETERS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_id",
  "ref",
  // How the visit came: `share` (a link a person sent) or `mcp` (a link an
  // agent handed out). Short fixed labels, never personal data.
  "via",
] as const;

/** Production measurements never include localhost or preview hosts. */
export function isAnalyticsHostAllowed(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "buffaloprojects.com" &&
      parsed.port === ""
    );
  } catch {
    return false;
  }
}

/**
 * A builder's own pages (`/b/<handle>` and `/b/<handle>/<project>`) are
 * private, so analytics names their shape, never the handle or project. An
 * order page and a buyer's order are open to whoever holds the link, so the
 * link stays out too.
 */
export function analyticsPrivatePath(pathname: string): string | null {
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] === "order" && parts.length > 1) {
    return parts[1] === "yours" ? "/order/yours/:link" : "/order/:link";
  }
  if (parts[0] !== "b" || parts.length < 2) {
    return null;
  }
  return parts.length === 2 ? "/b/:handle" : "/b/:handle/:project";
}

/** Only campaign labels, never searches, recovery tokens or click identifiers. */
export function analyticsPageUrl(value: string, baseUrl: string): string {
  try {
    const url = new URL(value, baseUrl);
    url.pathname = analyticsPrivatePath(url.pathname) ?? url.pathname;
    const campaign = new URLSearchParams();
    for (const key of CAMPAIGN_PARAMETERS) {
      const label = url.searchParams.get(key);
      // Short campaign labels can be shared; arbitrary text and emails cannot.
      if (label && /^[A-Za-z0-9][A-Za-z0-9._~-]{0,99}$/.test(label)) {
        campaign.set(key, label);
      }
    }
    url.search = campaign.toString();
    url.hash = "";
    return url.toString();
  } catch {
    return "/";
  }
}

export interface AnalyticsPrivacySignals {
  doNotTrack?: string | null;
  globalPrivacyControl?: boolean;
}

export function analyticsPrivacySignal(
  signals: AnalyticsPrivacySignals | undefined = typeof navigator ===
  "undefined"
    ? undefined
    : navigator,
): boolean {
  return signals?.doNotTrack === "1" || signals?.globalPrivacyControl === true;
}

const CONTENT_GROUPS = {
  jobs: "jobs",
  events: "events",
  tonight: "events",
  organizations: "organizations",
  b: "builders",
  builders: "builders",
  asks: "asks",
  ask: "asks",
  data: "data",
  reports: "data",
  methodology: "data",
} as const;

type ContentSection = keyof typeof CONTENT_GROUPS;
type ContentGroup = (typeof CONTENT_GROUPS)[ContentSection] | "home" | "other";

function isContentSection(value: string): value is ContentSection {
  return Object.hasOwn(CONTENT_GROUPS, value);
}

/**
 * The section a page belongs to, sent as GA4's `content_group` so reports can
 * compare new and returning visitors by section instead of by single URL.
 */
export function analyticsContentGroup(pathname: string): ContentGroup {
  const section = pathname.split("/")[1] ?? "";
  if (section === "") {
    return "home";
  }
  return isContentSection(section) ? CONTENT_GROUPS[section] : "other";
}
