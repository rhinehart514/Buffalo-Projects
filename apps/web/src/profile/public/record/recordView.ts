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
  readonly verb: "Said by" | "Reported by";
  readonly who: string;
  /** ISO time, or null when the source gives none. */
  readonly at: string | null;
}

export interface StatementModel {
  readonly id: string;
  readonly text: string;
  readonly signer: Signer;
  /** Present for the owner only. */
  readonly reach?: Reach | undefined;
  readonly href?: string | null;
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
  /** Its Stage as a word, read from the Grid: "Building", "Live". */
  readonly stage?: string | null | undefined;
  /** The people the owner named on it, kept when its sharing changes. */
  readonly team?: readonly string[] | undefined;
  /** Hidden by Buffalo Projects, so only Buffalo Projects can show it again. */
  readonly held?: true | undefined;
  /** A picture the owner put up for it, at an address anyone can open. */
  readonly picture?: string | null | undefined;
  /** Its own site, as the owner or its repository gave it. */
  readonly site?: string | null | undefined;
  /** Commits in the last 30 days, as GitHub counted them. */
  readonly activity?: Activity | null | undefined;
}

/**
 * What GitHub counted for a repository over the last 30 days: the total and,
 * on imports that hold it, one count a day, oldest first. Never estimated.
 */
export interface Activity {
  readonly commits: number;
  /** GitHub stopped counting: there were more. */
  readonly capped: boolean;
  /** Up to 30 daily counts, oldest first; empty when the import predates it. */
  readonly byDay: readonly number[];
}

/**
 * What the person is credited for on someone else's project, once both the
 * project's builder and the person agreed to show it. Never the person's own.
 */
export interface CreditFact {
  readonly id: string;
  /** Their part, from their side: "Helped make". */
  readonly part: string;
  readonly title: string;
  /** The project's page, when it has one. */
  readonly href: string | null;
  /** The project's builder, who confirmed it. */
  readonly of: string | null;
  readonly at: string;
}

/** A place the person is elsewhere, as they gave it. */
export interface LinkFact {
  readonly label: string;
  readonly href: string;
}

export interface RecordFacts {
  readonly handle: string;
  readonly name: string;
  readonly oneLiner: string | null;
  readonly avatarUrl: string | null;
  readonly privacy: BuilderPrivacy;
  readonly links: readonly LinkFact[];
  readonly lastActiveAt: string | null;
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
  /** Credits on others' projects: work too, but never theirs to hide. */
  readonly credits: readonly CreditFact[];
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
  links: z.array(z.object({ label: z.string(), href: z.string() })),
  lastActiveAt: iso,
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
      stage: z.string().nullable().optional(),
      team: z.array(z.string()).optional(),
      held: z.literal(true).optional(),
      picture: z.string().nullable().optional(),
      site: z.string().nullable().optional(),
      activity: z
        .object({
          commits: z.number().int().min(0),
          capped: z.boolean(),
          byDay: z.array(z.number().int().min(0)).max(30),
        })
        .nullable()
        .optional(),
    }),
  ),
  credits: z.array(
    z.object({
      id: z.string(),
      part: z.string(),
      title: z.string(),
      href: z.string().nullable(),
      of: z.string().nullable(),
      at: z.string(),
    }),
  ),
  hiddenProjects: z.number().int().min(0),
});

/** Where a row stands, said as words: who stands behind it, and when. */
export interface Standing {
  readonly word: string;
  readonly tone: "good" | "quiet";
  readonly at: string | null;
}

export interface WorkRow {
  /** `${kind}:${id}`, as the owner's controls name it. */
  readonly id: string;
  readonly title: string;
  /** What it is, in its own words. */
  readonly line: string | null;
  /** What the shelf says about it: "9 commits in the last 30 days". */
  readonly detail: string | null;
  /** Its Stage as a word, when the Grid reads one. */
  readonly stage: string | null;
  readonly href: string | null;
  /** Their part: "Makes it", "Helped make". */
  readonly part: string;
  /** Whose project it is, when it is not theirs. */
  readonly of: string | null;
  readonly standing: Standing;
  /** Present for the owner only. */
  readonly reach?: Reach | undefined;
  /** A credit is shown by both sides, so the owner cannot hide it here. */
  readonly fixed?: true | undefined;
  /** Its picture, its site's mark, both or neither: Thumb draws the letter. */
  readonly picture?: string | null | undefined;
  readonly mark?: string | null | undefined;
  /** Its own site, when it is not where the row's name already leads. */
  readonly site?: string | null | undefined;
  /** What GitHub counted over the last 30 days. */
  readonly activity?: Activity | null | undefined;
}

export interface WitnessRow {
  readonly id: string;
  readonly who: string;
  readonly said: string;
  readonly standing: Standing;
  /** Present for the owner only. */
  readonly reach?: Reach | undefined;
  /** Hidden by Buffalo Projects: the owner has no control to change it. */
  readonly held?: true | undefined;
}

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
  /** One row per thing they made or helped make. */
  readonly work: readonly WorkRow[];
  /** What others who saw the work said, kept apart from the work itself. */
  readonly witnessed: readonly WitnessRow[];
  readonly roles: {
    readonly statements: readonly StatementModel[];
    readonly reach?: Reach | undefined;
  } | null;
  /** The owner's own projects not on the page yet. Empty for visitors. */
  readonly shelf: readonly WorkFact[];
  /** Where they are elsewhere, as they gave it. */
  readonly links: readonly LinkFact[];
  readonly lastActiveAt: string | null;
}

/** Whether a visitor can open the page today. */
export function pageReachesVisitors(facts: RecordFacts): boolean {
  return facts.privacy === "public" && facts.profilesOpen;
}

/** First and last word's first letters, whole characters; "?" with none. */
function initialsOf(name: string): string {
  const words = name
    .trim()
    .split(/\s+/u)
    .filter((word) => /^[\p{L}\p{N}]/u.test(word));
  const first = Array.from(words[0] ?? "");
  const last = Array.from(words.at(-1) ?? "");
  const letters =
    words.length > 1 ? `${first[0]}${last[0]}` : first.slice(0, 2).join("");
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

function whoWord(facts: RecordFacts, audience: Audience, fact: WorkFact) {
  return fact.source.by === "github"
    ? "Reported by GitHub"
    : `Said by ${personWord(facts, audience)}`;
}

/** The site's mark, served from our own origin; null without a site. */
export function siteMark(site: string | null | undefined): string | null {
  if (!site) {
    return null;
  }
  try {
    const { hostname } = new URL(site);
    return `/api/project-import/icon?host=${encodeURIComponent(hostname)}`;
  } catch {
    return null;
  }
}

function reachOf(isPublic: boolean, audience: Audience): Reach | undefined {
  return audience === "owner" ? (isPublic ? "Public" : "Only you") : undefined;
}

function workRow(
  fact: WorkFact,
  facts: RecordFacts,
  audience: Audience,
): WorkRow {
  const site = fact.site ?? null;
  const activity = fact.activity ?? null;
  return {
    id: `${fact.kind}:${fact.id}`,
    title: fact.title,
    line: fact.line,
    // The count reads as its own column once there is one.
    detail: activity ? null : (fact.detail ?? null),
    stage: fact.stage ?? null,
    href: fact.href,
    part: "Makes it",
    of: null,
    standing: {
      word: whoWord(facts, audience, fact),
      tone: "quiet",
      at: fact.at,
    },
    reach: reachOf(fact.isPublic, audience),
    picture: fact.picture ?? null,
    mark: siteMark(site),
    site: site && site !== fact.href ? site : null,
    activity,
  };
}

function creditRow(credit: CreditFact, audience: Audience): WorkRow {
  return {
    id: `credit:${credit.id}`,
    title: credit.title,
    line: null,
    detail: null,
    stage: null,
    href: credit.href,
    part: credit.part,
    of: credit.of,
    standing: {
      word: credit.of ? `Confirmed by ${credit.of}` : "Confirmed",
      tone: "good",
      at: credit.at,
    },
    reach: audience === "owner" ? "Public" : undefined,
    fixed: true,
  };
}

function witnessRow(fact: WorkFact, audience: Audience): WitnessRow {
  return {
    id: `vouch:${fact.id}`,
    who: fact.title,
    said: fact.line ?? fact.title,
    standing: { word: "Not confirmed", tone: "quiet", at: fact.at },
    reach: reachOf(fact.isPublic, audience),
    held: fact.held,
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
  const work = [
    ...facts.work
      .filter((fact) => fact.kind !== "vouch" && fact.isPublic)
      .map((fact) => workRow(fact, facts, audience)),
    ...facts.credits.map((credit) => creditRow(credit, audience)),
  ];
  const witnessed = facts.work
    .filter((fact) => fact.kind === "vouch" && (fact.isPublic || owner))
    .map((fact) => witnessRow(fact, audience));
  return {
    audience,
    name: facts.name,
    initials: initialsOf(facts.name),
    avatarUrl: facts.avatarUrl,
    oneLiner,
    wants,
    work,
    witnessed,
    roles,
    links: facts.links,
    lastActiveAt: facts.lastActiveAt,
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
  if (view.witnessed.length > 0) {
    parts.push(
      plural(view.witnessed.length, "person who saw it", "people who saw it"),
    );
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
  // While pages are closed nothing is public, so there is nothing to publish:
  // a project goes out by its own link, to the people it is sent to.
  if (!facts.profilesOpen) {
    return {
      title: "Only you can see this page",
      detail: "Pages aren't public right now. Share a project by its link.",
      canPublish: false,
    };
  }
  return {
    title: "Only you can see this page",
    detail: `Publishing shows ${listWords(visitorReads(facts))}.`,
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
