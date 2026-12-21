// What a sign-in grants, in the words a person reads before they allow it.
// Client-safe. Derived from the scopes the server actually grants, never
// from what a request says it wants: the server grants a fixed set, so the
// card lists that set, no more and no less.

import type { AgentScope } from "@buffalo/schema";

/**
 * What sign-in grants: OAUTH_SCOPES in oauth.ts, which is server-only. A test
 * holds the two equal.
 */
export const SIGN_IN_SCOPES = ["read", "record", "sources", "team"] as const;

export type ConsentIcon =
  | "read"
  | "record"
  | "sources"
  | "team"
  | "reach"
  | "time"
  | "profile"
  | "events"
  | "asks"
  | "notices";

export interface ConsentLine {
  readonly icon: ConsentIcon;
  readonly line: string;
}

/** Each record scope as one line: what the record's own rules let it do. */
const SCOPE_LINE: Readonly<
  Record<Exclude<AgentScope, "loops" | "manage">, string>
> = {
  read: "Read your projects: their notes, records, measures and handoffs",
  // assertCanStart: record with no project limit starts active projects.
  record:
    "Add notes, checks and measures to your projects, start new ones, and hand off work on them",
  sources: "Attach repos and sites, and connect Stripe or Plausible",
  team: "Read your teams, fill in their columns, and draft jobs for your organization that only its team sees",
};

function scopeLines(scopes: readonly AgentScope[]): ConsentLine[] {
  return scopes.flatMap((scope) =>
    scope === "loops" || scope === "manage"
      ? []
      : [{ icon: scope, line: SCOPE_LINE[scope] }],
  );
}

/**
 * Sign-in from an agent app (/oauth/authorize): an agent key with
 * SIGN_IN_SCOPES on every project the person is on. It lasts until the person
 * switches it off on Agents; there is no subset to pick, because the
 * server grants the whole set.
 */
export interface ConsentTerms {
  readonly can: readonly ConsentLine[];
  readonly cannot: readonly string[];
}

export const OAUTH_CONSENT = {
  can: [
    ...scopeLines(SIGN_IN_SCOPES),
    { icon: "reach", line: "Every project you’re on, now and later" },
    { icon: "time", line: "Until you switch it off on Agents" },
  ],
  cannot: [
    "Publish anything, or change who is on a project or a team",
    "Rename, pause or delete a project",
    "Make, change or switch off agents",
    "See your password",
  ],
} satisfies ConsentTerms;

/**
 * The scopes an account key (`bp_`, what `buffalo login` makes) gets on the
 * project record: `authenticateRecord` in http.ts. A test holds the two equal.
 */
export const ACCOUNT_KEY_RECORD_SCOPES = ["read", "record", "sources"] as const;

/**
 * The terminal (/cli/login): an account key that lasts a year
 * (API_KEY_LIFETIME_MS) and acts as the person on the project record and on
 * every route that takes a session or that key (`selectBuilderIdentity`
 * with "session-or-key", and `recordRequest`).
 */
export const CLI_CONSENT = {
  can: [
    ...scopeLines(ACCOUNT_KEY_RECORD_SCOPES),
    { icon: "team", line: "Read your teams" },
    { icon: "profile", line: "Read your profile" },
    {
      icon: "events",
      line: "See and change which nights you’re going to",
    },
    {
      icon: "asks",
      line: "Read and send asks, applications and agreements, and change what you asked to hear about",
    },
    { icon: "notices", line: "Turn your email notices off or on" },
    { icon: "reach", line: "Every project you’re on, now and later" },
    {
      icon: "time",
      line: "For a year. Signing in another terminal replaces it",
    },
  ],
  cannot: [
    "Publish anything, or change who is on a project or a team",
    "Rename, pause or delete a project",
    "Make, change or switch off agents",
    "See your password",
  ],
} satisfies ConsentTerms;
