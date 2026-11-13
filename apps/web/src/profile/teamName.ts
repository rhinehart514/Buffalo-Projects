/** What a team with no name of its own is called. */
export const UNNAMED_TEAM = "Your team";

/** The page title for a team: its name, or "Your team" until it has one. */
export function teamTitle(name: string | undefined | null): string {
  return name?.trim() || UNNAMED_TEAM;
}

/**
 * The name a new team starts with, from the signed-in person: their first
 * name, never anyone else's. With no name to go on, "Your team".
 */
export function yourTeamName(
  displayName: string | null | undefined,
  email: string | null | undefined,
): string {
  const first =
    displayName?.trim().split(/\s+/)[0] ||
    email?.split("@")[0]?.split(/[._+-]/)[0] ||
    "";
  if (!first) {
    return UNNAMED_TEAM;
  }
  const word = first.charAt(0).toUpperCase() + first.slice(1);
  return `${word}’s team`;
}

/**
 * Whether a person's row has a button: you leave your own place, an owner
 * removes the others, and the owner can't leave their own team (with nobody
 * else on it there is nothing to leave; with others, ownership passes by
 * join date only if the owner's membership ends, which this page never does).
 */
export function rowMove(
  viewerIsOwner: boolean,
  rowRole: "owner" | "member",
  rowUid: string,
  viewerUid: string | undefined,
): boolean {
  if (rowRole === "owner") {
    return false;
  }
  return rowUid === viewerUid || viewerIsOwner;
}
