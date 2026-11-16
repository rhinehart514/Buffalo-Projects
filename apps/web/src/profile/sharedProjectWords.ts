const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

/** "Nov 13": one space, whatever spacing the locale data carries. */
export function sentOn(iso: string): string {
  return DAY.format(new Date(iso)).replace(/\s+/g, " ").trim();
}

/** An address as a person says it: no scheme, no "www.", no trailing slash. */
export function addressLabel(url: string): string {
  return url
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "");
}

/** The first word of whoever it goes to, as the send button says it. */
export function firstOf(to: string): string {
  return to.trim().replace(/^@/, "").split(/\s+/)[0] ?? "";
}

/** The send sheet's one blue action: whose link it copies. */
export function copyLabel(to: string): string {
  const first = firstOf(to);
  return first ? `Copy ${first}’s link` : "Copy their link";
}

/**
 * The two true things about sending, in one line: a private project opens to
 * anyone holding the link from now on, and the person sees only what was sent.
 */
export function sendTerms(count: number, privateCount: number): string {
  const one = count === 1;
  const opens =
    privateCount === 0
      ? ""
      : one
        ? "Sending sets it to Link only, so anyone with the link can open it. "
        : "Sending sets the private ones to Link only, so anyone with the link can open them. ";
  return `${opens}They see only ${one ? "this project" : "these projects"}, nothing else of yours.`;
}

/** What happens once the link is out, said to the sender. */
export function afterSend(to: string, count: number): string {
  const first = firstOf(to) || "them";
  return count === 1
    ? `Paste it to ${first} in a text, an email or a message. They don’t need an account, and when they open it you’ll see it on the project’s page.`
    : `Paste them to ${first} in a text, an email or a message. They don’t need an account, and when they open one you’ll see it on that project’s page.`;
}
