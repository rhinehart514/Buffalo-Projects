export interface Application {
  id: string;
  name: string;
  email: string;
  school?: string;
  track: string;
  diagnostics: {
    hasIdea: boolean | null;
    talkedToUsers: boolean | null;
    hasProduct: boolean | null;
    hasRealUsers: boolean | null;
  };
  whatToBuild?: string;
  startupStatus?: string;
  whyBuffaloProjects: string;
  heardAbout?: string;
  status: "pending" | "accepted" | "rejected";
  inviteStatus?: "sent" | "claimed";
  submittedAt: string;
  score?: number;
}

export type Tab =
  | "applications"
  | "info-sessions"
  | "mentors"
  | "builders"
  | "pods"
  | "opportunities"
  | "orgs";

export interface OrgItem {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  linkedinUrl?: string;
  description?: string;
  memberUids: string[];
  createdBy: string;
}

export interface BuilderItem {
  uid: string;
  name: string;
  handle: string;
  email: string;
  track: string;
  role: string;
  mode: string;
  podId?: string;
  currentWeek?: number;
  status?: string;
  tags: string[];
  projectTitle: string;
}

export interface PodItem {
  id: string;
  name: string;
  leadId: string;
  memberIds: string[];
  cohort: string;
}

export interface OpportunityItem {
  id: string;
  title: string;
  description: string;
  organization: string;
  type: string;
  tags: string[];
  deadline?: string;
  link: string;
  active: boolean;
}

export interface InfoSessionSignup {
  id: string;
  name: string;
  email: string;
  interest?: string;
  submittedAt: string;
}

export interface Mentor {
  id: string;
  name: string;
  email: string;
  expertise?: string;
  contributionTypes?: string[];
  submittedAt: string;
}
