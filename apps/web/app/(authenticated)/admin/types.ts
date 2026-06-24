export type Tab =
  | "users"
  | "access"
  | "vouches"
  | "proposals"
  | "cohort"
  | "logs"
  | "crons";

export interface BuilderItem {
  uid: string;
  name: string;
  handle: string;
  email: string;
  track: string;
  role: string;
  mode: string;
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
