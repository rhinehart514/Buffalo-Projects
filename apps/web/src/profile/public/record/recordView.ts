// One person's public page as Statements, for the one reading it. The owner
// and a visitor read the same facts through the same function, so "View as
// visitor" and the real visitor page cannot drift apart. Pure and client-safe.

import { z } from "zod";

import { pastRoleSchema, type PastRole } from "@/background/contracts";
import {
  builderPrivacySchema,
  type BuilderPrivacy,
} from "@/domain/builderPrivacy";
import {
  termsSchema,
  wantKindSchema,
  WANT_WORDS,
  type Terms,
  type WantKind,
} from "@/wants/contracts";

export type Audience = "owner" | "visitor";

/**
 * Who a fact reaches, as the owner reads it. A word, never a dot. Statements
 * say Only you or Public; past roles, which are shown or not as a set, say
 * Shown or Hidden. Visitors never see one.
 */
export type Reach = "Only you" | "Public" | "Shown" | "Hidden";

/** Who stands behind a statement, and when they said it. */
export interface Signer {
  readonly verb: "Said by" | "Reported by" | "Vouched by";
  readonly who: string;
  /** ISO time, or null when the source gives none. */
  readonly at: string | null;
  /** A name someone typed, never checked: the line says so. */
  readonly unconfirmed?: true;
}

export interface StatementModel {
  readonly id: string;
  readonly text: string;
  readonly signer: Signer;
  /** Present for the owner only. */
  readonly reach?: Reach | undefined;
  readonly href?: string | null;
  /** Hidden by Buffalo Projects: the owner has no control to change it. */
  readonly held?: true | undefined;
}

/** One piece of work the person stands behind, or someone stands behind for them. */
export interface WorkFact {
  /** A Work Project id, a Grid project id ("owner/name"), or a vouch id. */
  readonly id: string;
  /**
   * `project` is a Work Project, `made` a Grid project (from GitHub or added
   * by the person), `vouch` what someone else said about their work.
   */
  readonly kind: "project" | "made" | "vouch";
  readonly title: string;
  readonly line: string | null;
  readonly href: string | null;
  readonly isPublic: boolean;
  /** Read from GitHub, said by the person, or vouched by someone named. */
  readonly source:
    | { readonly by: "you" }
    | { readonly by: "github" }
    | { readonly by: "vouch"; readonly name: string };
  readonly at: string | null;
  /** What the shelf says about it: "9 commits in the last 30 days". */
  readonly detail?: string | null | undefined;
  /** The people the owner named on it, kept when its sharing changes. */
  readonly team?: readonly string[] | undefined;
  /** Hidden by Buffalo Projects, so only Buffalo Projects can show it again. */
  readonly held?: true | undefined;
}

export interface RecordFacts {
  readonly handle: string;
  readonly name: string;
  readonly oneLiner: string | null;
  readonly avatarUrl: string | null;
  readonly privacy: BuilderPrivacy;
  /** PUBLIC_PROFILES_OPEN: whether any visitor can open a profile at all. */
  readonly profilesOpen: boolean;
  readonly wants: {
    readonly kinds: readonly WantKind[];
    readonly terms: Terms;
    readonly shown: boolean;
    readonly saidAt: string | null;
  };
  readonly roles: {
    readonly list: readonly PastRole[];
    /** Every line the person kept, for pasting again. Owner reads only. */
    readonly lines: readonly string[];
    readonly shown: boolean;
    readonly saidAt: string | null;
  };
  readonly work: readonly WorkFact[];
  /** Work Projects only the owner can see; a count, never their titles. */
  readonly hiddenProjects: number;
}

const iso = z.string().nullable();

/** The owner read's wire shape (`GET /api/builder/me/page`), checked in the browser. */
export const recordFactsSchema: z.ZodType<RecordFacts> = z.object({
  handle: z.string(),
  name: z.string(),
  oneLiner: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  privacy: builderPrivacySchema,
  profilesOpen: z.boolean(),
  wants: z.object({
    kinds: z.array(wantKindSchema),
    terms: termsSchema,
    shown: z.boolean(),
    saidAt: iso,
  }),
  roles: z.object({
    list: z.array(pastRoleSchema),
    lines: z.array(z.string()),
    shown: z.boolean(),
    saidAt: iso,
  }),
  work: z.array(
    z.object({
      id: z.string(),
      kind: z.enum(["project", "made", "vouch"]),
      title: z.string(),
      line: z.string().nullable(),
      href: z.string().nullable(),
      isPublic: z.boolean(),
      source: z.discriminatedUnion("by", [
        z.object({ by: z.literal("you") }),
        z.object({ by: z.literal("github") }),
        z.object({ by: z.literal("vouch"), name: z.string() }),
      ]),
      at: iso,
      detail: z.string().nullable().optional(),
      team: z.array(z.string()).optional(),
      held: z.literal(true).optional(),
    }),
  ),
  hiddenProjects: z.number().int().min(0),
});

export interface RecordView {
  readonly audience: Audience;
  readonly name: string;
  readonly initials: string;
  readonly avatarUrl: string | null;
  readonly oneLiner: StatementModel | null;
  /** Null when there is nothing to say to this reader. */
  readonly wants: {
    readonly statements: readonly StatementModel[];
    readonly reach?: Reach | undefined;
  } | null;
  readonly work: readonly StatementModel[];
  readonly roles: {
    readonly statements: readonly StatementModel[];
    readonly reach?: Reach | undefined;
  } | null;
  /** The owner's own projects not on the page yet. Empty for visitors. */
  readonly shelf: readonly WorkFact[];
}

/** Whether a visitor can open the page today. */
export function pageReachesVisitors(facts: RecordFacts): boolean {
  return facts.privacy === "public" && facts.profilesOpen;
}

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/u).filter(Boolean);
  const letters =
    words.length > 1
      ? `${words[0]?.[0] ?? ""}${words[words.length - 1]?.[0] ?? ""}`
      : (words[0]?.slice(0, 2) ?? "");
  return letters.toUpperCase() || "?";
}

/** "you" to the owner; their first name to everyone else. */
function personWord(facts: RecordFacts, audience: Audience): string {
  if (audience === "owner") {
    return "you";
  }
  return facts.name.trim().split(/\s+/u)[0] || facts.handle;
}

const WANT_SAYS = (kind: WantKind) => WANT_WORDS[kind].says.replace(/\.$/u, "");

/** The terms as the person typed them, in one line. */
export function termsLine(terms: Terms): string {
  return [terms.rate, terms.availability, terms.location]
    .map((value) => value?.trim())
    .filter(Boolean)
    .join(" · ");
}

function wantsStatements(
  facts: RecordFacts,
  audience: Audience,
): StatementModel[] {
  const who = personWord(facts, audience);
  const signer: Signer = { verb: "Said by", who, at: facts.wants.saidAt };
  const statements: StatementModel[] = [];
  if (facts.wants.kinds.length > 0) {
    statements.push({
      id: "wants",
      text: facts.wants.kinds.map(WANT_SAYS).join(" · "),
      signer,
    });
  }
  const terms = termsLine(facts.wants.terms);
  if (terms) {
    statements.push({ id: "terms", text: terms, signer });
  }
  const notFor = facts.wants.terms.notFor?.trim();
  if (notFor) {
    statements.push({ id: "not-for", text: `Not taking: ${notFor}`, signer });
  }
  return statements;
}

function roleText(role: PastRole): string {
  return [role.at ? `${role.title}, ${role.at}` : role.title, role.when]
    .filter(Boolean)
    .join(" · ");
}

function workStatement(
  fact: WorkFact,
  facts: RecordFacts,
  audience: Audience,
): StatementModel {
  const signer: Signer =
    fact.source.by === "github"
      ? { verb: "Reported by", who: "GitHub", at: fact.at }
      : fact.source.by === "vouch"
        ? {
            verb: "Vouched by",
            who: fact.source.name,
            at: fact.at,
            unconfirmed: true,
          }
        : { verb: "Said by", who: personWord(facts, audience), at: fact.at };
  const text =
    fact.kind === "vouch"
      ? (fact.line ?? fact.title)
      : fact.line
        ? `${fact.title}: ${fact.line}`
        : fact.title;
  return {
    id: `${fact.kind}:${fact.id}`,
    text,
    signer,
    href: fact.href,
    held: fact.held,
    reach:
      audience === "owner"
        ? fact.isPublic
          ? "Public"
          : "Only you"
        : undefined,
  };
}

/**
 * The page for one reader. A visitor gets only what the owner let out: their
 * one-liner, what they're after when shown, public work, past roles when
 * shown. The owner gets every fact with the word for who it reaches.
 */
export function recordView(facts: RecordFacts, audience: Audience): RecordView {
  const owner = audience === "owner";
  const who = personWord(facts, audience);
  const oneLiner = facts.oneLiner?.trim()
    ? {
        id: "one-liner",
        text: facts.oneLiner.trim(),
        signer: { verb: "Said by", who, at: null } satisfies Signer,
        reach: owner
          ? pageReachesVisitors(facts)
            ? ("Public" as const)
            : ("Only you" as const)
          : undefined,
      }
    : null;

  const wantStatements = wantsStatements(facts, audience);
  const wantsReach: Reach = facts.wants.shown ? "Public" : "Only you";
  const wants =
    owner || (facts.wants.shown && wantStatements.length > 0)
      ? {
          statements: wantStatements.map((statement) => ({
            ...statement,
            reach: owner ? wantsReach : undefined,
          })),
          reach: owner ? wantsReach : undefined,
        }
      : null;

  const roleStatements = facts.roles.list.map(
    (role, index): StatementModel => ({
      id: `role:${index}`,
      text: roleText(role),
      signer: { verb: "Said by", who, at: facts.roles.saidAt },
      reach: owner ? (facts.roles.shown ? "Shown" : "Hidden") : undefined,
    }),
  );
  const rolesReach: Reach = facts.roles.shown ? "Shown" : "Hidden";
  const roles =
    owner || (facts.roles.shown && roleStatements.length > 0)
      ? {
          statements: roleStatements,
          reach: owner ? rolesReach : undefined,
        }
      : null;

  // A vouch the owner hid stays on their own page so they can show it again.
  const work = facts.work
    .filter((fact) => fact.isPublic || (owner && fact.kind === "vouch"))
    .map((fact) => workStatement(fact, facts, audience));

  return {
    audience,
    name: facts.name,
    initials: initialsOf(facts.name),
    avatarUrl: facts.avatarUrl,
    oneLiner,
    wants,
    work,
    roles,
    shelf: owner
      ? facts.work.filter((fact) => fact.kind === "made" && !fact.isPublic)
      : [],
  };
}

function listWords(parts: readonly string[]): string {
  if (parts.length <= 1) {
    return parts[0] ?? "";
  }
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/** What a visitor would read, counted, in the owner's words. */
export function visitorReads(facts: RecordFacts): string[] {
  const view = recordView(facts, "visitor");
  const parts = ["your name"];
  if (view.oneLiner) {
    parts.push("your one-liner");
  }
  if (view.wants) {
    parts.push("what you're after");
  }
  if (view.work.length > 0) {
    parts.push(plural(view.work.length, "piece of work", "pieces of work"));
  }
  if (view.roles) {
    parts.push(plural(view.roles.statements.length, "past role", "past roles"));
  }
  return parts;
}

export interface DraftBar {
  readonly title: string;
  readonly detail: string;
  /** Whether Publish is the move: the page is not set to public yet. */
  readonly canPublish: boolean;
}

/**
 * What the owner's bar says. Null once visitors can read the page: then every
 * edit is live at once, with Undo, and nothing is waiting.
 */
export function draftBar(facts: RecordFacts): DraftBar | null {
  if (pageReachesVisitors(facts)) {
    return null;
  }
  const closed = facts.profilesOpen
    ? ""
    : " Visitors can't open profiles yet; yours opens when they do.";
  if (facts.privacy === "public") {
    return {
      title: "Only you can see this page",
      detail: `It's set to public.${closed}`,
      canPublish: false,
    };
  }
  return {
    title: "Only you can see this page",
    detail: `Publishing shows ${listWords(visitorReads(facts))}.${closed}`,
    canPublish: true,
  };
}

const DAY_MS = 86_400_000;

/** "today", "yesterday", "Nov 3", or "Nov 3, 2025", in Buffalo's time. */
export function whenWords(iso: string | null, nowMs: number): string | null {
  if (!iso) {
    return null;
  }
  const at = Date.parse(iso);
  if (Number.isNaN(at)) {
    return null;
  }
  const day = (ms: number) =>
    new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  if (day(at) === day(nowMs)) {
    return "today";
  }
  if (day(at) === day(nowMs - DAY_MS)) {
    return "yesterday";
  }
  const sameYear =
    new Date(at).toLocaleDateString("en-US", {
      year: "numeric",
      timeZone: "America/New_York",
    }) ===
    new Date(nowMs).toLocaleDateString("en-US", {
      year: "numeric",
      timeZone: "America/New_York",
    });
  return new Date(at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
    timeZone: "America/New_York",
  });
}
