import type { Tab } from "./types";

/** Every place in admin: a tab of `/admin`, or a page of its own. */
export type AdminPlace = Tab | "outcomes";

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
        key: "waitlist",
        label: "Waitlist",
        summary: "The line, and who has been let in.",
      },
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
      {
        key: "vouches",
        label: "Vouches",
        summary: "Hide or show a vouch on a builder's profile.",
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
        key: "outcomes",
        label: "Outcomes",
        summary:
          "What builders did with opportunities, counted from the record.",
      },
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
  if (key === "outcomes") {
    return "/admin/actions";
  }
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
    if (section.key === value && isTab(section.key)) {
      return section.key;
    }
  }
  return DEFAULT_TAB;
}

function isTab(key: AdminPlace): key is Tab {
  return key !== "outcomes";
}
