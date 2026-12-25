import type { PersonalData } from "@/domain/personalData";

/**
 * A person's place on each team, the invite links they made, and what they or
 * their agents wrote in a team's value columns. The team itself stays with the
 * people still on it (`departTeams` in store.ts runs first).
 */
export const TEAMS_PERSONAL_DATA: PersonalData = {
  linked: [
    { collection: "teamMembers", fields: ["uid"] },
    { collection: "teamInvites", fields: ["invitedBy"] },
    { collection: "teamValues", fields: ["byUid"] },
    { collection: "teamAsks", fields: ["holderId"] },
  ],
};
