import "server-only";

function openTo(): "everyone" | string[] {
  const gate = process.env["WHOLE_APP_OPEN"]?.trim() ?? "";
  return gate === "1"
    ? "everyone"
    : gate
        .split(",")
        .map((id) => id.trim())
        // "0" or "no" is nobody's account id.
        .filter((id) => id.length > 5);
}

/**
 * WHOLE_APP_OPEN, which only Jacob sets: `1` opens the new app to everyone,
 * with or without an account, a comma-separated list of account ids opens it
 * to those people, and unset answers 404 everywhere.
 */
export function wholeOpenFor(uid: string): boolean {
  const open = openTo();
  return open === "everyone" || open.includes(uid);
}

/** Whether it is open to anyone, so a page knows to load at all. */
export const wholeOpen = () => openTo().length > 0;

/** Whether somebody with no account may use it. */
export const wholeOpenToAll = () => openTo() === "everyone";
