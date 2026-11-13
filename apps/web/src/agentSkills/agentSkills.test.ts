import type { AgentSkill, Handoff, StoredCheck } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { deriveTeamAgentSkills, keyOfName } from "./derive";
import { listAgentSkills, putAgentSkills, sourceId } from "./store";
import { teamAgentSkills } from "./team";

import { importedProjectSchema } from "@/projectImport/github";
import { importStateSchema, type SharingLevel } from "@/projectImport/model";
import { createFirestoreFixture } from "@/test/firestoreFixture";
import { acceptInvite, createInvite, createTeam } from "@/teams/store";
import type { TeamReaders } from "@/teams/view";

const now = new Date("2026-11-13T12:00:00.000Z");
const day = (back: number) =>
  new Date(now.getTime() - back * 86_400_000).toISOString();

function skill(name: string, extra: Partial<AgentSkill> = {}): AgentSkill {
  return {
    name,
    description: `Does ${name}.`,
    hash: "0123456789ab",
    posts: [],
    ...extra,
  };
}

function check(
  analysis: string,
  runAt: string,
  extra: Partial<StoredCheck> = {},
): StoredCheck {
  return {
    repo: "me/app",
    analysis,
    verdict: "81",
    tone: "yes",
    detail: "",
    source: "",
    simulated: false,
    runAt,
    runBy: "seo skill",
    history: [],
    ...extra,
  };
}

function handoff(
  analysis: string,
  status: Handoff["status"],
  at: string,
): Handoff {
  return {
    id: `${analysis}-${at}`,
    repo: "me/app",
    kind: "check",
    analysis,
    title: "t",
    brief: "",
    status,
    createdAt: at,
    result: { summary: "s", finishedAt: at },
  };
}

describe("agent skill storage", () => {
  it("replaces one source's whole list and leaves the others", async () => {
    const { db } = createFirestoreFixture();
    await putAgentSkills("u1", "personal", [skill("seo"), skill("taste")], {
      db,
      now,
    });
    await putAgentSkills("u1", "repo:me/app", [skill("release")], { db, now });
    await putAgentSkills("u1", "personal", [skill("seo")], { db, now });
    const held = await listAgentSkills("u1", db);
    expect(
      held.map((part) => [part.source, part.skills.map((s) => s.name)]).sort(),
    ).toEqual([
      ["personal", ["seo"]],
      ["repo:me/app", ["release"]],
    ]);
  });

  it("drops a source when its list comes back empty, and keeps builders apart", async () => {
    const { db } = createFirestoreFixture();
    await putAgentSkills("u1", "personal", [skill("seo")], { db, now });
    await putAgentSkills("u2", "personal", [skill("other")], { db, now });
    await putAgentSkills("u1", "personal", [], { db, now });
    expect(await listAgentSkills("u1", db)).toEqual([]);
    expect(await listAgentSkills("u2", db)).toHaveLength(1);
  });

  it("names a source's document without slashes or colons", () => {
    expect(sourceId("repo:Me/App")).toBe("repo-me__app");
    expect(sourceId("personal")).toBe("personal");
  });
});

describe("what a skill has done", () => {
  const holder = (uid: string, ...skills: AgentSkill[]) => ({
    uid,
    name: uid,
    login: null,
    sources: [{ source: "personal" as const, skills, syncedAt: day(1) }],
  });

  it("unions people by skill name and matches a column by the skill's declared key", () => {
    const rows = deriveTeamAgentSkills(
      [
        holder("jacob", skill("seo", { posts: ["search"] })),
        holder("tasha", skill("SEO"), skill("taste")),
      ],
      {
        checks: [
          check("search", day(3), {
            measure: { value: 70, unit: "", better: "higher" },
          }),
          check("search", day(1), {
            measure: { value: 81, unit: "", better: "higher" },
            history: [{ value: 70, runAt: day(3) }],
          }),
        ],
        handoffs: [
          handoff("search", "done", day(2)),
          handoff("search", "failed", day(4)),
        ],
      },
    );
    const seo = rows.find((row) => row.name.toLowerCase() === "seo");
    expect(seo?.people.map((p) => p.uid).sort()).toEqual(["jacob", "tasha"]);
    expect(seo?.column?.key).toBe("search");
    expect(seo?.lastRun).toMatchObject({
      outcome: "posted",
      verdict: "81",
      at: day(1),
    });
    expect(seo?.handoffs).toEqual({ done: 1, failed: 1 });
    expect(seo?.trend).toEqual([70, 81]);
    expect(rows.find((row) => row.name === "taste")).toMatchObject({
      column: null,
      lastRun: null,
      trend: [],
    });
    // Skills that fill a column come first.
    expect(rows[0]?.name.toLowerCase()).toBe("seo");
  });

  it("matches an undeclared skill to a result whose key is its name, and reports a failed run", () => {
    expect(keyOfName("SEO audit!")).toBe("seo-audit");
    const [row] = deriveTeamAgentSkills([holder("jacob", skill("seo-audit"))], {
      checks: [],
      handoffs: [handoff("seo-audit", "failed", day(1))],
    });
    expect(row?.lastRun).toMatchObject({ outcome: "failed" });
    expect(row?.column).toBeNull();
  });
});

describe("the team's agent skills", () => {
  it("shows a teammate's personal skills and shared repositories' skills, never a private repository's", async () => {
    const { db } = createFirestoreFixture();
    const team = await createTeam("jacob", "T", { db, now });
    const invite = await createInvite(team.id, "jacob", "", { db, now });
    await acceptInvite(invite.token, "tasha", { db, now });
    const project = (fullName: string) => {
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
    };
    const shares = new Map<string, SharingLevel>([
      ["tokafor/erie", "team"],
      ["tokafor/diary", "private"],
    ]);
    const readers: TeamReaders = {
      name: async (uid) => uid,
      state: async (uid) =>
        uid === "tasha"
          ? importStateSchema.parse({
              login: "tokafor",
              importedAt: now.toISOString(),
              source: "oauth",
              projects: [...shares.keys()].map(project),
              choices: Object.fromEntries(
                [...shares].map(([repo, sharing]) => [
                  repo,
                  { show: true, sharing },
                ]),
              ),
            })
          : null,
      checks: async () => [],
      handoffs: async () => [],
    };
    await putAgentSkills("tasha", "personal", [skill("a11y")], { db, now });
    await putAgentSkills(
      "tasha",
      "repo:tokafor/erie",
      [skill("erie-release")],
      { db, now },
    );
    await putAgentSkills(
      "tasha",
      "repo:tokafor/diary",
      [skill("diary-secret")],
      { db, now },
    );
    await putAgentSkills("jacob", "repo:jacob/private", [skill("mine-only")], {
      db,
      now,
    });

    const asJacob = await teamAgentSkills(team.id, "jacob", readers, db);
    expect(asJacob.map((row) => row.name).sort()).toEqual([
      "a11y",
      "erie-release",
      "mine-only",
    ]);
    expect(asJacob.find((row) => row.name === "a11y")?.people[0]?.uid).toBe(
      "tasha",
    );
    const asTasha = await teamAgentSkills(team.id, "tasha", readers, db);
    expect(asTasha.map((row) => row.name).sort()).toEqual([
      "a11y",
      "diary-secret",
      "erie-release",
    ]);
  });
});
