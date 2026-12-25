import "server-only";

function openTo(): "everyone" | string[] {
  const gate = process.env["PROJECT_SCOUT_OPEN"]?.trim() ?? "";
  return gate === "1"
    ? "everyone"
    : gate
        .split(",")
        .map((id) => id.trim())
        // "0" or "no" is nobody's account id.
        .filter((id) => id.length > 5);
}

/**
 * PROJECT_SCOUT_OPEN, which only Jacob sets: `1` opens the scout to everyone,
 * a comma-separated list of account ids opens it to those people, and unset
 * keeps it off: every route answers 404, nothing shows and no tool lists it.
 */
export function scoutOpenFor(uid: string): boolean {
  const open = openTo();
  return open === "everyone" || open.includes(uid);
}

/** Whether it is open to anyone, so a scheduled run knows to look. */
export const scoutOpen = () => openTo().length > 0;
