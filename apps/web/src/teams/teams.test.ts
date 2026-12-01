import type { Handoff, StoredCheck } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { ownerOf } from "./contracts";
import {
  acceptInvite,
  createInvite,
  createTeam,
  deleteTeam,
  listInvites,
  readTeam,
  removeMember,
  requireMember,
  revokeInvite,
  teamMembers,
  transferOwnership,
  updateTeam,
} from "./store";
import { describeInvite, teamProjects, type TeamReaders } from "./view";

import {
  importedProjectSchema,
  type ImportedProject,
} from "@/projectImport/github";
import {
  importStateSchema,
  type ImportState,
  type SharingLevel,
} from "@/projectImport/model";
import { EMPTY_INTEREST } from "@/interest/contracts";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const now = new Date("2026-11-12T12:00:00.000Z");

function project(fullName: string): ImportedProject {
  const [owner = "", name = ""] = fullName.split("/");
  return importedProjectSchema.parse({
    fullName,
    name,
    owner,
    ownerIsOrg: false,
    private: false,
    description: null,
    topics: [],
    languages: [],
    liveUrl: null,
    liveUrlSource: null,
    liveStatus: null,
    lastDeploy: null,
    pushedAt: now.toISOString(),
    commits30d: 0,
    commitsCapped: false,
    agentCommits30d: 0,
    activeDays30d: 0,
    people: [],
    agents: [],
    stage: "quiet",
    findings: [],
  });
}

function state(
  login: string,
  shares: Record<string, SharingLevel>,
): ImportState {
  return importStateSchema.parse({
    login,
    importedAt: now.toISOString(),
    source: "oauth",
    projects: Object.keys(shares).map(project),
    choices: Object.fromEntries(
      Object.entries(shares).map(([repo, sharing]) => [
        repo,
        { show: true, sharing },
      ]),
    ),
  });
}

function check(repo: string): StoredCheck {
  return {
    repo,
    analysis: "search",
    verdict: "81",
    tone: "yes",
    detail: "",
    source: "",
    simulated: false,
    runAt: now.toISOString(),
    runBy: "seo skill",
    history: [],
  };
}

describe("teams", () => {
  it("makes the creator owner, lets a link bring one person in, and spends the link", async () => {
    const { db } = createFirestoreFixture();
    const team = await createTeam("jacob", "Jacob's team", { db, now });
    const invite = await createInvite(team.id, "jacob", "Tasha", { db, now });
    await acceptInvite(invite.token, "tasha", { db, now });
    const members = await teamMembers(team.id, db);
    expect(members.map((m) => [m.uid, m.role]).sort()).toEqual([
      ["jacob", "owner"],
      ["tasha", "member"],
    ]);
    await expect(
      acceptInvite(invite.token, "dev", { db, now }),
    ).rejects.toThrow("That invite has ended");
  });

  it("says whose team a link is for and who sent it, until it is spent or runs out", async () => {
    const { db } = createFirestoreFixture();
    const team = await createTeam("aaliyah", "Food Share", { db, now });
    const invite = await createInvite(team.id, "aaliyah", "", { db, now });
    const name = async (uid: string) => (uid === "aaliyah" ? "Aaliyah" : "?");
    expect(await describeInvite(invite.token, { db, now, name })).toEqual({
      team: "Food Share",
      invitedBy: "Aaliyah",
    });
    const later = new Date(now.getTime() + 15 * 86_400_000);
    expect(await describeInvite(invite.token, { db, now: later, name })).toBe(
      null,
    );
    await acceptInvite(invite.token, "jamal", { db, now });
    expect(await describeInvite(invite.token, { db, now, name })).toBe(null);
    expect(await describeInvite("nope", { db, now, name })).toBe(null);
  });

  it("refuses an invite past its days and anyone who isn't on the team", async () => {
    const { db } = createFirestoreFixture();
    const team = await createTeam("jacob", "T", { db, now });
    const invite = await createInvite(team.id, "jacob", "", { db, now });
    const later = new Date(now.getTime() + 15 * 86_400_000);
    await expect(
      acceptInvite(invite.token, "tasha", { db, now: later }),
    ).rejects.toThrow("That invite has ended");
    await expect(requireMember(team.id, "stranger", db)).rejects.toThrow(
      "You're not on this team.",
    );
  });

  it("lets only the owner change the agent's rules or remove others; anyone can leave", async () => {
    const { db } = createFirestoreFixture();
    const team = await createTeam("jacob", "T", { db, now });
    const invite = await createInvite(team.id, "jacob", "", { db, now });
    await acceptInvite(invite.token, "tasha", { db, now });
    await expect(
      updateTeam(team.id, "tasha", { agent: { appliesAt: null } }, db),
    ).rejects.toThrow("Only the team's owner");
    const updated = await updateTeam(
      team.id,
      "jacob",
      { agent: { appliesAt: null } },
      db,
    );
    expect(updated.agent.appliesAt).toBeNull();
    expect(updated.agent.answers).toBe(true);
    await expect(removeMember(team.id, "tasha", "jacob", db)).rejects.toThrow(
      "Only the team's owner can remove",
    );
    await removeMember(team.id, "tasha", "tasha", db);
    expect((await teamMembers(team.id, db)).map((m) => m.uid)).toEqual([
      "jacob",
    ]);
  });

  it("hands ownership to the earliest member when the owner has gone", () => {
    expect(
      ownerOf([
        {
          teamId: "t",
          uid: "b",
          role: "member",
          joinedAt: "2026-11-02T00:00:00.000Z",
        },
        {
          teamId: "t",
          uid: "a",
          role: "member",
          joinedAt: "2026-11-01T00:00:00.000Z",
        },
      ]),
    ).toBe("a");
  });

  it("shows teammates' work at Team or wider, never their private work, and your own in full", async () => {
    const { db } = createFirestoreFixture();
    const team = await createTeam("jacob", "T", { db, now });
    const invite = await createInvite(team.id, "jacob", "", { db, now });
    await acceptInvite(invite.token, "tasha", { db, now });
    const states = new Map<string, ImportState>([
      [
        "jacob",
        state("jrhine", {
          "jrhine/puckapi": "public",
          "jrhine/cruid": "private",
        }),
      ],
      [
        "tasha",
        state("tokafor", {
          "tokafor/erie": "team",
          "tokafor/diary": "private",
        }),
      ],
    ]);
    const handoff: Handoff = {
      id: "h1",
      repo: "tokafor/diary",
      kind: "fix",
      title: "Fix diary",
      brief: "",
      status: "queued",
      createdAt: now.toISOString(),
    };
    const readers: TeamReaders = {
      name: async (uid) => (uid === "jacob" ? "Jacob" : "Tasha"),
      state: async (uid) => states.get(uid) ?? null,
      checks: async (uid) =>
        uid === "tasha" ? [check("tokafor/erie"), check("tokafor/diary")] : [],
      handoffs: async (uid) => (uid === "tasha" ? [handoff] : []),
      organization: async () => null,
      interest: async () => EMPTY_INTEREST,
    };
    const { view, members } = await teamProjects(team.id, "jacob", readers, db);
    expect(view.you).toBe("owner");
    const byPerson = Object.fromEntries(
      members.map((m) => [
        m.person.name,
        m.projects.map((p) => p.fullName).sort(),
      ]),
    );
    expect(byPerson).toEqual({
      Jacob: ["jrhine/cruid", "jrhine/puckapi"],
      Tasha: ["tokafor/erie"],
    });
    const tasha = members.find((m) => m.person.name === "Tasha");
    expect(tasha?.checks.map((c) => c.repo)).toEqual(["tokafor/erie"]);
    expect(tasha?.handoffs).toEqual([]);
  });
});

describe("the owner's ways out, and invites they can end", () => {
  // Jacob owns it, Tasha is on it, Dev was removed, and Stranger never joined.
  async function team() {
    const { db } = createFirestoreFixture();
    const made = await createTeam("jacob", "T", { db, now });
    for (const uid of ["tasha", "dev"]) {
      const invite = await createInvite(made.id, "jacob", "", { db, now });
      await acceptInvite(invite.token, uid, { db, now });
    }
    await removeMember(made.id, "jacob", "dev", db);
    return { db, id: made.id };
  }

  it("lists and ends invites for the owner only, and an ended invite no longer joins", async () => {
    const { db, id } = await team();
    const waiting = await createInvite(id, "tasha", "Amir", { db, now });
    const later = new Date(now.getTime() + 15 * 86_400_000);
    expect(
      (await listInvites(id, "jacob", { db, now })).map((i) => i.label),
    ).toEqual(["Amir"]);
    expect(await listInvites(id, "jacob", { db, now: later })).toEqual([]);
    for (const uid of ["tasha", "dev", "stranger"]) {
      await expect(listInvites(id, uid, { db, now })).rejects.toThrow();
      await expect(revokeInvite(id, uid, waiting.token, db)).rejects.toThrow();
    }
    await revokeInvite(id, "jacob", waiting.token, db);
    expect(await listInvites(id, "jacob", { db, now })).toEqual([]);
    await expect(
      acceptInvite(waiting.token, "amir", { db, now }),
    ).rejects.toThrow("That invite has ended");
    expect(await describeInvite(waiting.token, { db, now })).toBe(null);
    await expect(revokeInvite(id, "jacob", waiting.token, db)).rejects.toThrow(
      "already ended",
    );
  });

  it("never ends another team's invite", async () => {
    const { db, id } = await team();
    const other = await createTeam("jacob", "Other", { db, now });
    const theirs = await createInvite(other.id, "jacob", "", { db, now });
    await expect(revokeInvite(id, "jacob", theirs.token, db)).rejects.toThrow(
      "already ended",
    );
    await acceptInvite(theirs.token, "amir", { db, now });
  });

  it("hands the team to a member; the old owner loses the owner's moves and can leave", async () => {
    const { db, id } = await team();
    for (const [actor, target] of [
      ["tasha", "tasha"],
      ["dev", "tasha"],
      ["stranger", "tasha"],
    ] as const) {
      await expect(transferOwnership(id, actor, target, db)).rejects.toThrow();
    }
    await expect(transferOwnership(id, "jacob", "dev", db)).rejects.toThrow(
      "not on this team",
    );
    await expect(transferOwnership(id, "jacob", "jacob", db)).rejects.toThrow(
      "already own",
    );
    await transferOwnership(id, "jacob", "tasha", db);
    expect((await requireMember(id, "tasha", db)).you.role).toBe("owner");
    expect((await requireMember(id, "jacob", db)).you.role).toBe("member");
    await expect(
      updateTeam(id, "jacob", { name: "Mine again" }, db),
    ).rejects.toThrow("Only the team's owner");
    await removeMember(id, "jacob", "jacob", db);
    expect((await teamMembers(id, db)).map((m) => [m.uid, m.role])).toEqual([
      ["tasha", "owner"],
    ]);
  });

  it("lets only the owner delete the team, with every place and link on it", async () => {
    const { db, id } = await team();
    const waiting = await createInvite(id, "jacob", "", { db, now });
    for (const uid of ["tasha", "dev", "stranger"]) {
      await expect(deleteTeam(id, uid, db)).rejects.toThrow();
    }
    expect(await readTeam(id, db)).not.toBe(null);
    await deleteTeam(id, "jacob", db);
    expect(await readTeam(id, db)).toBe(null);
    expect(await teamMembers(id, db)).toEqual([]);
    await expect(
      acceptInvite(waiting.token, "amir", { db, now }),
    ).rejects.toThrow("That invite has ended");
    await expect(requireMember(id, "tasha", db)).rejects.toThrow();
  });
});
