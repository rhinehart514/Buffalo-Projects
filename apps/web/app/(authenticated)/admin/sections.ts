import type { Tab } from "./types";

/** Every place in admin is a tab of `/admin`. */
export type AdminPlace = Tab;

export interface AdminSection {
  readonly key: AdminPlace;
  readonly label: string;
  /** One line under the title: what the section is for and its one rule. */
  readonly summary: string;
}

export interface AdminGroup {
  readonly label: string;
  readonly sections: readonly AdminSection[];
}

export const ADMIN_GROUPS: readonly AdminGroup[] = [
  {
    label: "Now",
    sections: [
      {
        key: "overview",
        label: "Overview",
        summary: "What needs you, what is moving, and how fresh the data is.",
      },
    ],
  },
  {
    label: "Builders",
    sections: [
      {
        key: "cohort",
        label: "Cohort",
        summary:
          "Interest and availability for cohorts. Email these people only about these cohorts, never for marketing or referrals.",
      },
      {
        key: "users",
        label: "Users",
        summary: "Every builder account. Suspend or delete from its row.",
      },
      {
        key: "access",
        label: "Access",
        summary: "Who can see and change what, and where each builder stands.",
      },
    ],
  },
  {
    label: "Organizations",
    sections: [
      {
        key: "stewardship",
        label: "Stewardship",
        summary:
          "Approval creates a revocable steward grant; rejection grants nothing. Every decision records who reviewed it and why.",
      },
      {
        key: "discovery",
        label: "Discovery",
        summary:
          "Verified partners, their connection keys and their rolling query allowance.",
      },
      {
        key: "employer-reads",
        label: "Employer replies",
        summary:
          "Links that let an employer answer for their own listings, and what they published.",
      },
    ],
  },
  {
    label: "Jobs and events",
    sections: [
      {
        key: "events",
        label: "Events",
        summary:
          "The inbox, sources and one-off events. What you approve publishes at the next daily refresh.",
      },
      {
        key: "job-reports",
        label: "Job reports",
        summary: "Listings people reported, by employer and reason.",
      },
      {
        key: "demand",
        label: "Demand",
        summary: "What people searched for, and what came back empty.",
      },
      {
        key: "clicks",
        label: "Clicks",
        summary: "Outbound clicks to employers and organizers, by day.",
      },
    ],
  },
  {
    label: "Operations",
    sections: [
      {
        key: "logs",
        label: "Logs",
        summary: "What admins, crons and webhooks did, newest first.",
      },
    ],
  },
];

export const ADMIN_SECTIONS: readonly AdminSection[] = ADMIN_GROUPS.flatMap(
  (group) => group.sections,
);

/** The tab `/admin` opens on when the address names none. */
export const DEFAULT_TAB: Tab = "overview";

export function adminHref(key: AdminPlace): string {
  return key === DEFAULT_TAB ? "/admin" : `/admin?tab=${key}`;
}

export function adminSection(key: AdminPlace): AdminSection {
  const found = ADMIN_SECTIONS.find((section) => section.key === key);
  if (!found) {
    throw new Error(`Unknown admin section: ${key}`);
  }
  return found;
}

/** The tab an address asks for, or the default when it names none we know. */
export function tabFromParam(value: string | null): Tab {
  for (const section of ADMIN_SECTIONS) {
    if (section.key === value) {
      return section.key;
    }
  }
  return DEFAULT_TAB;
}
