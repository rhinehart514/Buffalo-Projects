"use server";

import {
  PROJECT_HEADINGS,
  type ProjectHeading,
  RECORD_LIMITS,
  recordIdSchema,
  sourceKindSchema,
  type SourceKind,
} from "@buffalo/schema";
import { z } from "zod";

import { lookAtProjects } from "@/builders/projectsVisit";
import { verifyBuilderSubject } from "@/builders/requestAuth";
import { getBuilder } from "@/builders/service";
import { fundingProgramPath } from "@/funding/catalog";
import type { FundingFitState } from "@/funding/fit";
import type { NetworkSubject } from "@/lib/http/networkAuth";
import { checkRateLimit } from "@/lib/http/rateLimit";
import { shellYours, type ShellYours } from "@/profile/shellYours";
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
import { forkInputSchema, forkProject } from "@/projectRecord/lineage";
import {
  readBuilderPage,
  readProjectPage,
  readProjectsYouAreOn,
  type BuilderPage,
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
  turnOffShareLink,
  turnOnShareLink,
} from "@/projectRecord/shareLinks";
import {
  attachSource,
  changeBrief,
  detachSource,
  listAgentKeys,
  listEvents,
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
  | { readonly ok: false; readonly error: string };

const tokenSchema = z.string().min(20).max(8192);
const handleSchema = z.string().trim().min(1).max(64);

async function subjectOf(token: string): Promise<NetworkSubject | null> {
  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) {
    return null;
  }
  return verifyBuilderSubject(
    new Request("https://buffaloprojects.com/owner", {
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
    return { ok: false, error: "Sign in again to change your project." };
  }
  try {
    return { ok: true, value: await work(subject) };
  } catch (error) {
    if (error instanceof RecordRuleBroken) {
      return { ok: false, error: error.message };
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

/** The project's share link token, or null while it has none. */
export async function projectShareLink(
  token: string,
  projectId: string,
): Promise<OwnerResult<{ readonly link: string | null }>> {
  return asOwner(token, "read its link", async (subject) => ({
    link: await shareLinkOf(
      adminDb,
      personGrant(subject.uid),
      recordIdSchema.parse(projectId),
    ),
  }));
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

/** One project you own: whether its link is on, and who asked to join from it. */
export interface YourSharing {
  readonly projectId: string;
  readonly name: string;
  readonly link: string | null;
  readonly asks: readonly JoinAsk[];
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
        const [link, people] = await Promise.all([
          shareLinkOf(adminDb, grant, project.id),
          readJoinAsks(adminDb, grant, project.id),
        ]);
        return {
          projectId: project.id,
          name: project.name,
          link,
          asks: people.asks,
        };
      }),
    );
  });
}

const addressSchema = z.string().trim().min(3).max(500);

/** Rename one of your projects: a person's words, never a source's. */
export async function renameProject(
  token: string,
  projectId: string,
  name: string,
): Promise<OwnerResult<{ readonly name: string }>> {
  return asOwner(token, "rename it", async (subject) => {
    const id = recordIdSchema.parse(projectId);
    const project = await loadProject(adminDb, id);
    const renamed = await updateProject(
      adminDb,
      personGrant(subject.uid),
      id,
      {
        expectedRevision: project.revision,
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
}

/**
 * Move one of your projects to the back burner, or bring it back: stored as
 * status paused, so it leaves the main table and its sources aren't read
 * nightly. A person's move; its record stays.
 */
export async function setBackBurner(
  token: string,
  projectId: string,
  onBackBurner: boolean,
): Promise<OwnerResult<{ readonly onBackBurner: boolean }>> {
  return asOwner(
    token,
    onBackBurner ? "move it to the back burner" : "bring it back",
    async (subject) => {
      const id = recordIdSchema.parse(projectId);
      const project = await loadProject(adminDb, id);
      const moved = await updateProject(
        adminDb,
        personGrant(subject.uid),
        id,
        {
          expectedRevision: project.revision,
          status: onBackBurner ? "paused" : "active",
        },
        new Date(),
      );
      return { onBackBurner: moved.status === "paused" };
    },
  );
}

/** Start a new project from one you own: its notes come along, nothing else. */
export async function forkYourProject(
  token: string,
  projectId: string,
  name?: string,
): Promise<OwnerResult<{ readonly projectId: string }>> {
  return asOwner(token, "fork it", async (subject) => {
    const fork = await forkProject(
      adminDb,
      personGrant(subject.uid),
      recordIdSchema.parse(projectId),
      forkInputSchema.parse(name === undefined ? {} : { name }),
      new Date(),
    );
    return { projectId: fork.id };
  });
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

/** Yes puts them on the project as an equal owner; no clears the ask. */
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
  readonly fit: Exclude<FundingFitState, "not-for-you">;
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
              fit: program.fit,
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

/** The project's company facts, as its people wrote them. */
export async function companyFacts(
  token: string,
  projectId: string,
): Promise<OwnerResult<readonly CompanyFactRow[]>> {
  return asOwner(token, "read the company facts", async (subject) => {
    const project = await loadProject(adminDb, recordIdSchema.parse(projectId));
    authorize(personGrant(subject.uid), project, "read");
    return project.brief.lines
      .filter((line) => line.section === "company" && line.state === "kept")
      .map((line) => ({ lineId: line.id, text: line.text }));
  });
}

const companyLineSchema = z.string().trim().min(1).max(400);

/** Write one company fact: a person's act, in person. */
export async function changeCompanyFact(
  token: string,
  projectId: string,
  text: string,
): Promise<OwnerResult<readonly CompanyFactRow[]>> {
  const done = await asOwner(token, "change the company facts", (subject) =>
    changeBrief(
      adminDb,
      personGrant(subject.uid),
      recordIdSchema.parse(projectId),
      { op: "write", section: "company", text: companyLineSchema.parse(text) },
      new Date(),
    ),
  );
  return done.ok ? companyFacts(token, projectId) : done;
}

/**
 * Where the owners say a project is going, kept as one brief line; null takes
 * it back. Their own note: it never moves Stage and nobody else reads it.
 */
export async function setProjectHeading(
  token: string,
  projectId: string,
  heading: ProjectHeading | null,
): Promise<OwnerResult<{ readonly heading: ProjectHeading | null }>> {
  return asOwner(token, "keep where it's going", async (subject) => {
    const id = recordIdSchema.parse(projectId);
    const grant = personGrant(subject.uid);
    if (heading === null) {
      const project = await loadProject(adminDb, id);
      authorize(grant, project, "manage");
      const line = project.brief.lines.find(
        (l) => l.section === "heading" && l.state === "kept",
      );
      if (line) {
        await changeBrief(
          adminDb,
          grant,
          id,
          { op: "write", section: "heading", text: "", lineId: line.id },
          new Date(),
        );
      }
      return { heading: null };
    }
    const next = z.enum(PROJECT_HEADINGS).parse(heading);
    await changeBrief(
      adminDb,
      grant,
      id,
      { op: "write", section: "heading", text: next },
      new Date(),
    );
    return { heading: next };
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
  readonly project: BuilderPage["projects"][number];
  /**
   * Your place on it: "owner" for your own; "contributor" or "viewer" on
   * someone else's you are on (its team, or its owners added you), which
   * reads its record and never its owner's controls.
   */
  readonly role: MemberRole;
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
    const [page, theirs, teams] = await Promise.all([
      readBuilderPage(adminDb, own.handle, subject.uid),
      readProjectsYouAreOn(adminDb, subject.uid),
      teamsOf(subject.uid, adminDb),
    ]);
    if (!page || "movedTo" in page || !page.isOwner) {
      return null;
    }
    const onIt = [
      ...page.projects.map((project) => ({
        project,
        role: "owner" as const,
        ownerName: null,
      })),
      ...theirs.map((each) => ({
        project: each.view,
        role: each.role,
        ownerName: each.owner.name,
      })),
    ];
    // Each project names its team only when the person is on that team.
    const [inTeam, teamNames] = await Promise.all([
      teamOfProjects(
        adminDb,
        onIt.map((each) => each.project.id),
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
    const builders = new Map<string, Awaited<ReturnType<typeof getBuilder>>>();
    const keys = new Map<string, Awaited<ReturnType<typeof listAgentKeys>>>();
    const builderOf = async (uid: string) => {
      if (!builders.has(uid)) {
        builders.set(uid, uid === subject.uid ? own : await getBuilder(uid));
      }
      return builders.get(uid) ?? null;
    };
    const keysOf = async (uid: string) => {
      if (!keys.has(uid)) {
        keys.set(uid, await listAgentKeys(adminDb, uid));
      }
      return keys.get(uid) ?? [];
    };
    const projects = await Promise.all(
      onIt.map(async ({ project, role, ownerName }): Promise<YourProject> => {
        const stored = await loadProject(adminDb, project.id).catch(() => null);
        const memberIds = [
          subject.uid,
          ...(stored?.memberIds ?? []).filter((id) => id !== subject.uid),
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
        const recent = await listEvents(
          adminDb,
          personGrant(subject.uid),
          project.id,
          { limit: 40 },
        ).catch(() => ({ events: [] }));
        const lastHere = new Map<string, { did: string; at: string }>();
        for (const event of recent.events) {
          if (
            event.actor.kind === "agent" &&
            !lastHere.has(event.actor.keyId)
          ) {
            lastHere.set(event.actor.keyId, {
              did: event.title,
              at: event.recordedAt,
            });
          }
        }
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
          ownerName,
          team: teamOf(project.id),
          people,
          agents,
          since: stored?.createdAt ?? null,
        };
      }),
    );
    return { handle: own.handle, name: own.name, projects };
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
 * Which of these projects recorded anything after `after`: one small read
 * each (newest first, one record), so an open Projects page can re-read only
 * what moved instead of every chart. Projects the person may not read are
 * left out.
 */
export async function readYourNews(
  token: string,
  projectIds: readonly string[],
  after: string,
): Promise<OwnerResult<readonly string[]>> {
  const since = z.string().datetime().parse(after);
  return asOwner(token, "check for news", async (subject) => {
    const grant = personGrant(subject.uid);
    const moved = await Promise.all(
      readingIdsSchema.parse(projectIds).map(async (id) => {
        try {
          authorize(grant, await loadProject(adminDb, id), "read");
        } catch (error) {
          if (error instanceof RecordRuleBroken) {
            return null;
          }
          throw error;
        }
        const snap = await projectRef(adminDb, id)
          .collection(RECORD_COLLECTIONS.events)
          .where("recordedAt", ">", since)
          .limit(1)
          .get();
        return snap.empty ? null : id;
      }),
    );
    return moved.filter((id): id is string => id !== null);
  });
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

/** A project whose readings fail shows no dots; the sidebar still opens. */
function sidebarReadingFailed(error: Error): null {
  logger.error("[owner] sidebar readings failed", error);
  return null;
}

/**
 * What the sidebar shows a signed-in builder: every project they are on
 * (their own, then a team's or one they were added to), and the days
 * their connected sources saw work, from the same readings as the table.
 * Empty before their Builder exists, so the card still asks for a source.
 */
export async function readYourShell(
  token: string,
): Promise<OwnerResult<ShellYours | null>> {
  return asOwner(token, "open your projects", async (subject) => {
    const own = await getBuilder(subject.uid);
    if (!own?.handle) {
      return shellYours(own?.name ?? null, []);
    }
    const now = new Date();
    const [page, theirs] = await Promise.all([
      readBuilderPage(adminDb, own.handle, subject.uid),
      readProjectsYouAreOn(adminDb, subject.uid, now),
    ]);
    if (!page || "movedTo" in page || !page.isOwner) {
      return null;
    }
    const grant = personGrant(subject.uid);
    // Every project they are on, as Projects lists them: their own first.
    const projects = await Promise.all(
      [...page.projects, ...theirs.map((each) => each.view)].map(
        async (project) => ({
          id: project.id,
          name: project.name,
          path: project.path,
          stage: project.stage,
          picture: project.picture,
          readings: await readProjectReadings(
            adminDb,
            grant,
            project.id,
            now,
          ).catch(sidebarReadingFailed),
        }),
      ),
    );
    return shellYours(own.name ?? null, projects);
  });
}
