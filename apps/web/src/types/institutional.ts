// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — INSTITUTIONAL TYPES
// Classes and enrollment for professor roster views
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface Class {
  id: string;
  name: string;
  professorId: string;
  inviteCode: string; // nanoid(10)
  semester?: string;
  institution?: string;
  createdAt: Date;
}

export interface ClassEnrollment {
  id: string;
  classId: string;
  builderId: string;
  enrolledAt: Date;
  status: "active" | "dropped";
}

/**
 * Roster entry — enriched enrollment with builder data.
 * Used in the professor's roster view.
 */
export interface RosterEntry {
  builderId: string;
  name: string;
  handle: string;
  projectTitle: string;
  latestMilestoneWeek: number | null;
  latestMilestoneDate: string | null;
  enrolledAt: Date;
  status: "active" | "dropped";
}
