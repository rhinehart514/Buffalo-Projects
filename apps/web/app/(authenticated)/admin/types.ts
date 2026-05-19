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

export type Tab = "users" | "access" | "vouches" | "logs" | "crons";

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
  oneLiner?: string;
  privacy?: "private" | "link" | "public" | "encrypted";
  showInDirectory?: boolean;
  logVisible?: boolean;
  openTo?: Array<"hiring" | "collab" | "mentoring" | "feedback">;
  createdAt?: string | Date | { seconds?: number; _seconds?: number };
  lastActiveAt?: string | Date | { seconds?: number; _seconds?: number };
}
