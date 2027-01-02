"use server";

import {
  PROJECT_HEADINGS,
  type ProjectHeading,
  projectStatusSchema,
  RECORD_LIMITS,
  recordIdSchema,
  type RecordProject,
  sourceKindSchema,
  type SourceKind,
} from "@buffalo/schema";
import { z } from "zod";

import { sharedProject, type SharedProject } from "./sharedProject";

import { lookAtProjects } from "@/builders/projectsVisit";
import { verifyBuilderSubject } from "@/builders/requestAuth";
import { getBuilder } from "@/builders/service";
import { fundingProgramPath } from "@/funding/catalog";
import type { FundingFitState } from "@/funding/fit";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { authorize, RecordRuleBroken } from "@/projectRecord/core";
import { readProjectFunding } from "@/projectRecord/funding";
import { readWaiting, type Waiting } from "@/projectRecord/handoffStore";
import {
  answerJoin,
  askToJoin,
  joinStateByLink,
  readJoinAsks,
  type JoinAsk,
  type JoinState,
  type ProjectPerson,
} from "@/projectRecord/joins";
import { keepProject, keepSaidSchema } from "@/projectRecord/keep";
import { projectsWithNews } from "@/projectRecord/newsStore";
import {
  pastProjectsShown,
  PROJECTS_SHOWN,
  readBuilderPage,
  readProjectPage,
  readSharedProject,
  readYourList,
  type BuilderPage,
  type ListedProject,
  type MemberRole,
  type ProjectPage,
} from "@/projectRecord/publicRead";
import {
  addAddressProject,
  attachAddress,
  listRepoCandidates,
} from "@/projectRecord/read/claim";
import type { ProofAsk } from "@/projectRecord/read/proof";
import {
  readProjectReadings,
  type ProjectReadings,
} from "@/projectRecord/readings";
import {
  shareLinkOf,
  sharedNotesOf,
  turnOffSharedNote,
  turnOffShareLink,
  turnOnShareLink,
  type SharedNoteRead,
} from "@/projectRecord/shareLinks";
import {
  attachSource,
  changeBrief,
  changeProjectMembers,
  detachSource,
  listAgentKeys,
  loadProject,
  personGrant,
  projectRef,
  projectsOf,
  RECORD_COLLECTIONS,
  type RepoCandidate,
  updateProject,
} from "@/projectRecord/store";
import { teamOfProjects } from "@/projectRecord/teamLinksStore";
import { adminDb } from "@/services/firebaseAdmin";
import type { NetworkSubject } from "@/services/http/networkAuth";
import { checkRateLimit } from "@/services/http/rateLimit";
import { readTeam, teamsOf } from "@/teams/store";
import { calendarDay } from "@/time/buffaloDate";
import { logger } from "@/utils/logger";

/*
 * What only the owner of a builder page may do on it, decided on the server
 * from the caller's own ID token. Every action re-checks who is asking; the
 * page never tells the server who owns it.
 */

export type OwnerResult<T> =
  | { readonly ok: true; readonly value: T }
  | {
      readonly ok: false;
      readonly error: string;
      /** Nobody this server knows: signed out, or an account with no Builder yet. */
      readonly unknown?: true;
      /** Someone changed it since this page read it: read it again and keep what was typed. */
      readonly conflict?: {
        /** The words that stand now, when that is what changed. */
        readonly now: string | null;
      };
    };

const tokenSchema = z.string().min(20).max(8192);
const handleSchema = z.string().trim().min(1).max(64);

async function subjectOf(token: string): Promise<NetworkSubject | null> {
  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) {
    return null;
  }
  return verifyBuilderSubject(
    new Request(`${PUBLIC_SITE_URL}/owner`, {
      headers: { Authorization: `Bearer ${parsed.data}` },
    }),
    { requireBuilder: true },
  );
}

async function asOwner<T>(
  token: string,
  what: string,
  work: (subject: NetworkSubject) => Promise<T>,
): Promise<OwnerResult<T>> {
  const subject = await subjectOf(token);
  if (!subject) {
    return {
      ok: false,
      error: "Sign in again to change your project.",
      unknown: true,
    };
  }
  try {
    return { ok: true, value: await work(subject) };
  } catch (error) {
    if (error instanceof RecordRuleBroken) {
      return {
        ok: false,
        error: error.message,
        ...(error.code === "conflict" && { conflict: { now: null } }),
      };
    }
    logger.error(`[owner] ${what} failed`, error);
    return { ok: false, error: `Couldn’t ${what}. Try again.` };
  }
}

/**
 * Pasting or attaching an address reads pages elsewhere for the person, so
 * each person gets a budget an hour (`api.project-paste`).
 */
async function withinPasteBudget(uid: string): Promise<void> {
  const outcome = await checkRateLimit("api.project-paste", `uid:${uid}`);
  if (!outcome.allowed) {
    const minutes = Math.max(1, Math.ceil(outcome.retryAfterSeconds / 60));
    throw new RecordRuleBroken(
      "forbidden",
      outcome.unavailable
        ? "Adding links is paused for a moment. Try again in a few minutes."
        : `That’s a lot of links in an hour. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`,
    );
  }
}

/** Every open handoff waiting on the signed-in person, oldest first. */
export async function readWaitingOnYou(
  token: string,
): Promise<OwnerResult<Waiting>> {
  return asOwner(token, "read what is waiting on you", (subject) =>
    readWaiting(adminDb, personGrant(subject.uid)),
  );
}

/** The signed-in builder's own page, everything on it; null for anyone else's. */
export async function readOwnPage(
  token: string,
  handle: string,
): Promise<OwnerResult<BuilderPage | null>> {
  return asOwner(token, "open your page", async (subject) => {
    const page = await readBuilderPage(
      adminDb,
      handleSchema.parse(handle),
      subject.uid,
    );
    return page && !("movedTo" in page) && page.isOwner ? page : null;
  });
}

/** A project the signed-in builder is on, every line on it. */
export async function readOwnProject(
  token: string,
  handle: string,
  projectId: string,
): Promise<OwnerResult<ProjectPage | null>> {
  return asOwner(token, "open your project", async (subject) => {
    const page = await readProjectPage(
      adminDb,
      handleSchema.parse(handle),
      recordIdSchema.parse(projectId),
      subject.uid,
    );
    // Your own, or someone else's you are on (its record, not its controls).
    return page && (page.isOwner || page.role !== null) ? page : null;
  });
}

/** Turn a project's share link on, or off to take the project back. */
export async function setProjectShareLink(
  token: string,
  projectId: string,
  on: boolean,
): Promise<OwnerResult<{ readonly link: string | null }>> {
  return asOwner(token, "change its link", async (subject) => {
    const id = recordIdSchema.parse(projectId);
    const grant = personGrant(subject.uid);
    if (on) {
      return { link: await turnOnShareLink(adminDb, grant, id, new Date()) };
    }
    await turnOffShareLink(adminDb, grant, id);
    return { link: null };
  });
}

/** Turn off one note shared from a project you own: its link stops opening at once. */
export async function turnOffNote(
  token: string,
  projectId: string,
  noteToken: string,
): Promise<OwnerResult<{ readonly off: true }>> {
  return asOwner(token, "turn the note off", async (subject) => {
    await turnOffSharedNote(
      adminDb,
      personGrant(subject.uid),
      recordIdSchema.parse(projectId),
      noteToken,
    );
    return { off: true as const };
  });
}

/** One project you own: whether its link is on, who asked to join from it, and the notes shared from it. */
export interface YourSharing {
  readonly projectId: string;
  readonly name: string;
  readonly link: string | null;
  readonly asks: readonly JoinAsk[];
  /** Notes shared by link without the project, newest first. */
  readonly notes: readonly SharedNoteRead[];
}

/**
 * Every project the signed-in person owns, with its link and who is waiting
 * on a yes: the same reads the project's own controls make, one per project,
 * so the chip, the Share popover, Projects and Settings all say one thing.
 */
export async function readYourSharing(
  token: string,
): Promise<OwnerResult<readonly YourSharing[]>> {
  return asOwner(token, "read what you share", async (subject) => {
    const grant = personGrant(subject.uid);
    const owned = (await projectsOf(adminDb, subject.uid)).filter(
      (project) => project.members[subject.uid] === "owner",
    );
    return Promise.all(
      owned.map(async (project) => {
        const [link, people, notes] = await Promise.all([
          shareLinkOf(adminDb, grant, project.id),
          readJoinAsks(adminDb, grant, project.id),
          sharedNotesOf(adminDb, grant, project.id),
        ]);
        return {
          projectId: project.id,
          name: project.name,
          link,
          asks: people.asks,
          notes,
        };
      }),
    );
  });
}

const addressSchema = z.string().trim().min(3).max(500);

/** A refused change of words, with the words that stand in their place. */
async function withWhatStands<T>(
  done: OwnerResult<T>,
  projectId: string,
  field: "name" | "line",
): Promise<OwnerResult<T>> {
  // Refused as changed only once the person was let in to change it.
  return !done.ok && done.conflict
    ? {
        ...done,
        conflict: { now: (await loadProject(adminDb, projectId))[field] },
      }
    : done;
}

/**
 * Rename one of your projects: a person's words, never a source's. `seen` is
 * the name the page showed: one someone else gave it since isn't replaced.
 */
export async function renameProject(
  token: string,
  projectId: string,
  name: string,
  seen: string,
): Promise<OwnerResult<{ readonly name: string }>> {
  const done = await asOwner(token, "rename it", async (subject) => {
    const renamed = await updateProject(
      adminDb,
      personGrant(subject.uid),
      recordIdSchema.parse(projectId),
      {
        seen: { name: z.string().parse(seen) },
        name: z
          .string()
          .trim()
          .min(1, "Give it a name")
          .max(RECORD_LIMITS.nameLength)
          .parse(name),
      },
      new Date(),
    );
    return { name: renamed.name };
  });
  return withWhatStands(done, projectId, "name");
}

/**
 * The words under a project's name, which its link shows: change them, or
 * take them off with "". `seen` is what the page showed before.
 */
export async function setProjectWords(
  token: string,
  projectId: string,
  words: string,
  seen: string,
): Promise<OwnerResult<{ readonly words: string }>> {
  const done = await asOwner(token, "change its words", async (subject) => {
    const changed = await updateProject(
      adminDb,
      personGrant(subject.uid),
      recordIdSchema.parse(projectId),
      {
        seen: { line: z.string().parse(seen) },
        line: z.string().trim().max(RECORD_LIMITS.lineLength).parse(words),
      },
      new Date(),
    );
    return { words: changed.line };
  });
  return withWhatStands(done, projectId, "line");
}

/**
 * Exactly what a project's link shows, on or off: the page a reader gets, for
 * the owner to read before sending it.
 */
export async function readWhatItShows(
  token: string,
  projectId: string,
): Promise<OwnerResult<SharedProject>> {
  return asOwner(token, "read what its link shows", async (subject) => {
    const id = recordIdSchema.parse(projectId);
    // Whoever turned the link on is whose page it reads as.
    const page = await readSharedProject(adminDb, {
      projectId: id,
      ownerUid: subject.uid,
    });
    if (!page) {
      throw new RecordRuleBroken("not-found", "That project is unavailable");
    }
    return sharedProject(page);
  });
}

/**
 * Move one of your projects to the back burner, or bring it back: stored as
 * status paused, so it leaves the main table and its sources aren't read
 * nightly. A person's move; its record stays. `seen` is the status the page
 * showed: one finished or moved since isn't moved back.
 */
export async function setBackBurner(
  token: string,
  projectId: string,
  onBackBurner: boolean,
  seen: ListedProject["status"],
): Promise<
  OwnerResult<{
    readonly onBackBurner: boolean;
    readonly status: ListedProject["status"];
  }>
> {
  return asOwner(
    token,
    onBackBurner ? "move it to the back burner" : "bring it back",
    async (subject) => {
      const moved = await updateProject(
        adminDb,
        personGrant(subject.uid),
        recordIdSchema.parse(projectId),
        {
          seen: { status: projectStatusSchema.parse(seen) },
          status: onBackBurner ? "paused" : "active",
        },
        new Date(),
      );
      return {
        onBackBurner: moved.status === "paused",
        status: moved.status,
      };
    },
  );
}

/** Add a public repository or site as a private project, read right away. */
export async function addRepository(
  token: string,
  address: string,
): Promise<
  OwnerResult<{
    readonly projectId: string;
    /** What a check of an outside service's page said, when it was one. */
    readonly line?: string;
  }>
> {
  return asOwner(token, "add it", async (subject) => {
    const parsed = addressSchema.parse(address);
    await withinPasteBudget(subject.uid);
    return addAddressProject(adminDb, subject.uid, parsed, new Date());
  });
}

/**
 * Attach a repository or site to one of your projects and read it now. Its
 * Stage moves only on what that read shows.
 */
export async function attachToProject(
  token: string,
  projectId: string,
  address: string,
): Promise<
  OwnerResult<{
    readonly kind: SourceKind;
    readonly label: string;
    readonly confirm: ProofAsk | null;
    readonly line: string | null;
  }>
> {
  return asOwner(token, "add that source", async (subject) => {
    const id = z.string().min(1).max(200).parse(projectId);
    const parsed = addressSchema.parse(address);
    await withinPasteBudget(subject.uid);
    return attachAddress(adminDb, subject.uid, id, parsed, new Date());
  });
}

/** The builder's public repositories not yet on a project, most active first. */
export async function repositoryCandidates(
  token: string,
): Promise<OwnerResult<readonly RepoCandidate[]>> {
  return asOwner(token, "read your repositories", (subject) =>
    listRepoCandidates(adminDb, subject.uid),
  );
}

const linkedSourceSchema = z.object({
  kind: sourceKindSchema,
  label: z.string().max(200),
  url: z.string().max(2048).nullable(),
});
export type LinkedSource = z.infer<typeof linkedSourceSchema>;

export interface UnlinkedSource {
  readonly kind: LinkedSource["kind"];
  readonly ref: string;
  readonly label: string;
  readonly countsPublicly: boolean;
}

const storedSourceSchema = z.object({
  id: recordIdSchema,
  kind: sourceKindSchema,
  key: z.string(),
  label: z.string(),
  url: z.string().nullable(),
  countsPublicly: z.boolean(),
});

/** Take a repo or site off a project; returns what puts it back. */
export async function unlinkSource(
  token: string,
  projectId: string,
  source: LinkedSource,
): Promise<OwnerResult<UnlinkedSource>> {
  return asOwner(token, "unlink it", async (subject) => {
    const id = recordIdSchema.parse(projectId);
    const wanted = linkedSourceSchema.parse(source);
    const snap = await projectRef(adminDb, id)
      .collection(RECORD_COLLECTIONS.sources)
      .get();
    const match = snap.docs
      .map((doc) => storedSourceSchema.safeParse(doc.data()).data)
      .find(
        (stored) =>
          stored &&
          stored.kind === wanted.kind &&
          stored.label === wanted.label &&
          stored.url === wanted.url,
      );
    if (!match) {
      throw new RecordRuleBroken("not-found", "That link is already gone");
    }
    await detachSource(
      adminDb,
      personGrant(subject.uid),
      id,
      match.id,
      new Date(),
    );
    return {
      kind: match.kind,
      // The key holds the normalized address after its kind.
      ref: match.url ?? match.key.slice(match.kind.length + 1),
      label: match.label,
      countsPublicly: match.countsPublicly,
    };
  });
}

const unlinkedSchema = z.object({
  kind: sourceKindSchema,
  ref: z.string().trim().min(1).max(500),
  label: z.string().max(120),
  countsPublicly: z.boolean(),
});

/** Undo an unlink: the same source, back on the same project. */
export async function relinkSource(
  token: string,
  projectId: string,
  source: UnlinkedSource,
): Promise<OwnerResult<boolean>> {
  return asOwner(token, "put it back", async (subject) => {
    const input = unlinkedSchema.parse(source);
    await attachSource(
      adminDb,
      personGrant(subject.uid),
      recordIdSchema.parse(projectId),
      input,
      new Date(),
    );
    return true;
  });
}

const linkTokenSchema = z.string().regex(/^[\w-]{32}$/u);

/** Who is on the project, and who is waiting on a yes to join it. */
export async function projectPeople(
  token: string,
  projectId: string,
): Promise<
  OwnerResult<{
    readonly people: readonly ProjectPerson[];
    readonly asks: readonly JoinAsk[];
  }>
> {
  return asOwner(token, "read who’s on it", (subject) =>
    readJoinAsks(
      adminDb,
      personGrant(subject.uid),
      recordIdSchema.parse(projectId),
    ),
  );
}

/**
 * Take someone off a project, which ends what they and their agents reach of
 * it at once; only whoever started it may. Yourself: you leave it.
 */
export async function takeOffProject(
  token: string,
  projectId: string,
  uid: string,
): Promise<
  OwnerResult<{
    /** Its link is still on, so someone taken off can still read that much. */
    readonly linkOn: boolean;
    /** It was in a team they kept it in, and is out of it now. */
    readonly leftTeam: boolean;
  }>
> {
  return asOwner(token, "change who’s on it", async (subject) => {
    const id = recordIdSchema.parse(projectId);
    const grant = personGrant(subject.uid);
    const inTeam = async () => (await teamOfProjects(adminDb, [id])).has(id);
    const before = await inTeam();
    await changeProjectMembers(
      adminDb,
      grant,
      id,
      { remove: [recordIdSchema.parse(uid)] },
      new Date(),
    );
    return {
      linkOn:
        uid !== subject.uid && (await shareLinkOf(adminDb, grant, id)) !== null,
      leftTeam: before && !(await inTeam()),
    };
  });
}

/** Yes puts them on the project as an owner; no clears the ask. */
export async function answerJoinAsk(
  token: string,
  projectId: string,
  uid: string,
  yes: boolean,
): Promise<OwnerResult<"joined" | "declined" | "gone">> {
  return asOwner(token, "answer that", (subject) =>
    answerJoin(
      adminDb,
      personGrant(subject.uid),
      recordIdSchema.parse(projectId),
      recordIdSchema.parse(uid),
      yes,
      new Date(),
    ),
  );
}

/** One program open on /funding today, and whether the project's facts meet its rules. */
export interface ProgramOpenToIt {
  readonly id: string;
  readonly name: string;
  readonly organizer: string;
  readonly path: string;
  /** Null until the project has a company fact to go on. */
  readonly fit: Exclude<FundingFitState, "not-for-you"> | null;
  /** For fit "check": what to look for on its page first. */
  readonly checkFirst?: readonly string[];
  readonly submitted: boolean;
}

/** The programs open to a project by its company facts: the same read its agents get from buffalo.funding. */
export async function fundingOpenTo(
  token: string,
  projectId: string,
): Promise<OwnerResult<readonly ProgramOpenToIt[]>> {
  return asOwner(token, "read the funding open to it", async (subject) => {
    const now = new Date();
    const overview = await readProjectFunding(
      adminDb,
      personGrant(subject.uid),
      recordIdSchema.parse(projectId),
      { programId: undefined, today: calendarDay(now), now },
    );
    if (!("programs" in overview)) {
      return [];
    }
    return overview.programs.flatMap((program) =>
      program.fit === "not-for-you"
        ? []
        : [
            {
              id: program.id,
              name: program.name,
              organizer: program.organizer,
              path: fundingProgramPath(program.id),
              fit: overview.company.length ? program.fit : null,
              checkFirst: overview.company.length ? program.checkFirst : [],
              submitted: program.submitted,
            },
          ],
    );
  });
}

export interface CompanyFactRow {
  readonly lineId: string;
  readonly text: string;
}

/** The project's company facts, and the version of its notes they were read at. */
export interface CompanyFactsRead {
  readonly rows: readonly CompanyFactRow[];
  /** What a change sends back: notes changed since then refuse it. */
  readonly version: number;
}

function companyFactsOf(project: RecordProject): CompanyFactsRead {
  return {
    rows: project.brief.lines
      .filter((line) => line.section === "company" && line.state === "kept")
      .map((line) => ({ lineId: line.id, text: line.text })),
    version: project.brief.version,
  };
}

/** The project's company facts, as its people wrote them. */
export async function companyFacts(
  token: string,
  projectId: string,
): Promise<OwnerResult<CompanyFactsRead>> {
  return asOwner(token, "read the company facts", async (subject) => {
    const project = await loadProject(adminDb, recordIdSchema.parse(projectId));
    authorize(personGrant(subject.uid), project, "read");
    return companyFactsOf(project);
  });
}

const companyLineSchema = z.string().trim().min(1).max(400);
const versionSchema = z.number().int().min(1);

/** Write one company fact: a person's act, in person. */
export async function changeCompanyFact(
  token: string,
  projectId: string,
  text: string,
  version: number,
): Promise<OwnerResult<CompanyFactsRead>> {
  return asOwner(token, "change the company facts", async (subject) =>
    companyFactsOf(
      await changeBrief(
        adminDb,
        personGrant(subject.uid),
        recordIdSchema.parse(projectId),
        {
          op: "write",
          section: "company",
          text: companyLineSchema.parse(text),
          expectedVersion: versionSchema.parse(version),
        },
        new Date(),
      ),
    ),
  );
}

/**
 * Where the owners say a project is going, kept as one brief line. Their own
 * note: it never moves Stage and nobody else reads it.
 */
export async function setProjectHeading(
  token: string,
  projectId: string,
  heading: ProjectHeading,
  version: number,
): Promise<OwnerResult<{ readonly version: number }>> {
  return asOwner(token, "keep where it's going", async (subject) => {
    const { brief } = await changeBrief(
      adminDb,
      personGrant(subject.uid),
      recordIdSchema.parse(projectId),
      {
        op: "write",
        section: "heading",
        text: z.enum(PROJECT_HEADINGS).parse(heading),
        expectedVersion: versionSchema.parse(version),
      },
      new Date(),
    );
    return { version: brief.version };
  });
}

/** Where the signed-in person stands with a project someone sent them. */
export async function joinState(
  token: string,
  link: string,
): Promise<OwnerResult<JoinState>> {
  return asOwner(token, "open that", (subject) =>
    joinStateByLink(adminDb, subject.uid, linkTokenSchema.parse(link)),
  );
}

/** "I work on this": its owners get one ask to say yes to. */
export async function askToJoinByLink(
  token: string,
  link: string,
): Promise<OwnerResult<JoinState>> {
  return asOwner(token, "ask to join", (subject) =>
    askToJoin(adminDb, subject.uid, linkTokenSchema.parse(link), new Date()),
  );
}

/** An agent that can work on a project, and whose it is. */
export interface ProjectAgent {
  readonly id: string;
  /** The name its owner or its app gave it: "Claude", "ChatGPT", "laptop". */
  readonly label: string;
  /** "you", or the teammate's name. */
  readonly whose: string;
  readonly lastUsedAt: string | null;
  /** The last thing it wrote on this project, from the project's own events. */
  readonly here: { readonly did: string; readonly at: string } | null;
}

export interface YourProject {
  readonly project: ListedProject;
  /**
   * Your place on it: "owner" for your own; "contributor" or "viewer" on
   * someone else's you are on (its team, or its owners added you), which
   * reads its record and never its owner's controls.
   */
  readonly role: MemberRole;
  /** You started it, or took that over: only you can delete it. */
  readonly canDelete: boolean;
  /** Whose it is when it isn't yours: its owner's name; null on your own. */
  readonly ownerName: string | null;
  /** The team it is in, when you are on that team. */
  readonly team: { readonly id: string; readonly name: string } | null;
  /** Everyone on it, the signed-in person first. */
  readonly people: readonly {
    readonly uid: string;
    readonly name: string;
    readonly photo: string | null;
  }[];
  /** Every agent of every person on it that may reach it, newest at work first. */
  readonly agents: readonly ProjectAgent[];
  /** When it was kept, the date its first proof (the owner's words) is from. */
  readonly since: string | null;
}

export interface YourProjects {
  readonly handle: string;
  readonly name: string;
  readonly projects: readonly YourProject[];
  /** How many this read stops at, when they are on more; null when it has all. */
  readonly stopsAt: number | null;
}

/**
 * Every project the signed-in builder is on, with the people and agents on
 * each: their own, then the ones someone else owns that they are on (a
 * team's projects, or one its owners added them to). One record that every
 * teammate and every teammate's agent works on.
 */
export async function readYourProjects(
  token: string,
): Promise<OwnerResult<YourProjects | null>> {
  return asOwner(token, "open your projects", async (subject) => {
    const own = await getBuilder(subject.uid);
    if (!own?.handle) {
      return null;
    }
    const [onIt, teams, more] = await Promise.all([
      readYourList(adminDb, own.handle, subject.uid),
      teamsOf(subject.uid, adminDb),
      pastProjectsShown(adminDb, subject.uid),
    ]);
    if (!onIt) {
      return null;
    }
    // Each project names its team only when the person is on that team.
    const [inTeam, teamNames] = await Promise.all([
      teamOfProjects(
        adminDb,
        onIt.map((each) => each.view.id),
      ),
      Promise.all(teams.map((member) => readTeam(member.teamId, adminDb))),
    ]);
    const names = new Map(
      teamNames.flatMap((team) =>
        team ? [[team.id, team.name] as const] : [],
      ),
    );
    const teamOf = (projectId: string) => {
      const id = inTeam.get(projectId);
      const name = id ? names.get(id) : undefined;
      return id && name ? { id, name } : null;
    };
    // Kept while they are read, so projects with the same people ask once.
    const builders = new Map<string, ReturnType<typeof getBuilder>>([
      [subject.uid, Promise.resolve(own)],
    ]);
    const keys = new Map<string, ReturnType<typeof listAgentKeys>>();
    const builderOf = (uid: string) => {
      const read = builders.get(uid) ?? getBuilder(uid);
      builders.set(uid, read);
      return read;
    };
    const keysOf = (uid: string) => {
      const read = keys.get(uid) ?? listAgentKeys(adminDb, uid);
      keys.set(uid, read);
      return read;
    };
    const projects = await Promise.all(
      onIt.map(async (each): Promise<YourProject> => {
        const { view: project, role, ownerName } = each;
        const memberIds = [
          subject.uid,
          ...each.memberIds.filter((id) => id !== subject.uid),
        ];
        const people = await Promise.all(
          memberIds.map(async (uid) => {
            const builder = await builderOf(uid);
            return {
              uid,
              name: uid === subject.uid ? "You" : (builder?.name ?? "Teammate"),
              photo: builder?.avatarUrl ?? null,
            };
          }),
        );
        // The newest event each agent key wrote on this project: where its
        // cursor sits and what it says it did. No event, no cursor here.
        const lastHere = new Map(
          each.here.map(({ keyId, did, at }) => [keyId, { did, at }]),
        );
        const agents = (
          await Promise.all(
            people.map(async (person) =>
              (await keysOf(person.uid))
                .filter(
                  (key) =>
                    !key.revokedAt &&
                    (key.projectIds === null ||
                      key.projectIds.includes(project.id)),
                )
                .map(
                  (key): ProjectAgent => ({
                    id: key.id,
                    label: key.label,
                    whose: person.uid === subject.uid ? "you" : person.name,
                    lastUsedAt: key.lastUsedAt,
                    here: lastHere.get(key.id) ?? null,
                  }),
                ),
            ),
          )
        )
          .flat()
          .sort((a, b) =>
            (b.lastUsedAt ?? "").localeCompare(a.lastUsedAt ?? ""),
          );
        return {
          project,
          role,
          canDelete: each.canDelete,
          ownerName,
          team: teamOf(project.id),
          people,
          agents,
          since: each.createdAt,
        };
      }),
    );
    return {
      handle: own.handle,
      name: own.name,
      projects,
      stopsAt: more ? PROJECTS_SHOWN : null,
    };
  });
}

/** Keep what was typed (an idea or an address) as a private project. */
export async function keepYourProject(
  token: string,
  said: string,
): Promise<OwnerResult<{ readonly projectId: string }>> {
  return asOwner(token, "keep it", async (subject) => {
    const parsed = keepSaidSchema.parse(said);
    await withinPasteBudget(subject.uid);
    return keepProject(adminDb, subject.uid, parsed, new Date());
  });
}

const readingIdsSchema = z.array(recordIdSchema).max(200);

/**
 * Which of these projects recorded anything after `after`, so an open Projects
 * page can re-read only what moved instead of every chart. Projects the person
 * may not read are left out.
 */
export async function readYourNews(
  token: string,
  projectIds: readonly string[],
  after: string,
): Promise<OwnerResult<readonly string[]>> {
  const since = z.string().datetime().parse(after);
  return asOwner(token, "check for news", (subject) =>
    projectsWithNews(
      adminDb,
      personGrant(subject.uid),
      readingIdsSchema.parse(projectIds),
      since,
    ),
  );
}

/**
 * Records that the person is looking at Projects and returns when they last
 * looked before this sitting (null the first time). Their own record only.
 */
export async function lookAtYourProjects(
  token: string,
): Promise<OwnerResult<string | null>> {
  return asOwner(token, "remember your last look", (subject) =>
    lookAtProjects(adminDb, subject.uid, new Date()),
  );
}

/**
 * Our own measures of each project, read from what its connected sources
 * wrote: a project the person may not read is left out, never guessed.
 */
export async function readYourReadings(
  token: string,
  projectIds: readonly string[],
  /** When the person last looked: what arrived after it comes back as `arrived`. */
  since: string | null = null,
): Promise<OwnerResult<Readonly<Record<string, ProjectReadings>>>> {
  const after = z.string().datetime().nullable().catch(null).parse(since);
  return asOwner(token, "read your measures", async (subject) => {
    const now = new Date();
    const grant = personGrant(subject.uid);
    const read = await Promise.all(
      readingIdsSchema.parse(projectIds).map(async (id) => {
        try {
          const entry: [string, ProjectReadings] = [
            id,
            await readProjectReadings(adminDb, grant, id, now, {
              privateSources: true,
              since: after,
            }),
          ];
          return entry;
        } catch (error) {
          if (error instanceof RecordRuleBroken) {
            return null;
          }
          throw error;
        }
      }),
    );
    return Object.fromEntries(
      read.filter(
        (entry): entry is [string, ProjectReadings] => entry !== null,
      ),
    );
  });
}
