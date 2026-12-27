// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  type ScoutAnswerInput,
  scoutAnswerInputSchema,
  scoutLookSchema,
} from "./contracts";
import type { ScoutSources } from "./openings";
import {
  forgetScoutAnswer,
  readScout,
  readScoutNews,
  saveScoutAnswer,
  saveScoutLook,
  stopScout,
} from "./store";
import { teamResultsCsv } from "./teamResults";

import { ACCOUNT_LINKS } from "@/account/deletion";
import { RECORD_COLLECTIONS } from "@/projectRecord/collectionsStore";
import {
  createProject,
  deleteProject,
  mintAgentKey,
  personGrant,
  verifyAgentKey,
} from "@/projectRecord/store";
import type { Purchase } from "@/publicRecords/purchases";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date("2026-12-25T15:00:00Z");
const mural: Purchase = {
  buyer: "Test Water Authority",
  what: "Lobby mural painting",
  type: "Other",
  year: 2024,
  award: "no-bid",
  amountUsd: 4_200,
  dataset: "abcd-1234",
};
const sources: ScoutSources = {
  events: [],
  programs: [],
  places: [],
  purchases: [mural],
};
const LOOK = scoutLookSchema.parse({
  making: "Murals for shops",
  kinds: ["buyer"],
  buyerWords: ["mural"],
});
const said = (key: string, over: Partial<ScoutAnswerInput> = {}) =>
  scoutAnswerInputSchema.parse({
    key,
    askedOn: "2026-12-01",
    said: "yes",
    answeredOn: "2026-12-11",
    ...over,
  });

beforeEach(() => vi.stubEnv("PROJECT_SCOUT_OPEN", "1"));
afterEach(() => vi.unstubAllEnvs());

async function setup() {
  const fixture = createFirestoreFixture();
  const { db } = fixture;
  const start = async (owner: string) => {
    const { id } = await createProject(
      db,
      personGrant(owner),
      { name: `${owner}'s murals`, line: "Murals", status: "active" },
      NOW,
    );
    return id;
  };
  const projectId = await start("ana");
  await db
    .collection(RECORD_COLLECTIONS.projects)
    .doc(projectId)
    .update({
      members: { ana: "owner", bo: "contributor", vi: "viewer" },
      memberIds: ["ana", "bo", "vi"],
    });
  const ana = personGrant("ana");
  await saveScoutLook(db, ana, projectId, LOOK, NOW);
  const read = (uid = "ana", id = projectId) =>
    readScout(db, personGrant(uid), id, NOW, sources);
  const answer = (
    uid: string,
    over: Partial<ScoutAnswerInput> = {},
    id = projectId,
  ) => saveScoutAnswer(db, personGrant(uid), id, said(key, over), NOW, sources);
  const [opening] = (await read()).openings;
  const { key } = opening!;
  return { ...fixture, start, projectId, ana, read, answer, key };
}

const kept = (values: Map<string, object>, collection: string) =>
  [...values.keys()].filter((path) => path.startsWith(`${collection}/`));

describe("who reaches a project's scout", () => {
  it("is nobody while it is off, and only the people named when it names them", async () => {
    const { read, answer, db, ana, projectId } = await setup();
    for (const gate of ["", "0", "ana2"]) {
      vi.stubEnv("PROJECT_SCOUT_OPEN", gate);
      await expect(read()).rejects.toMatchObject({ code: "not-found" });
      await expect(answer("ana")).rejects.toMatchObject({ code: "not-found" });
      await expect(
        readScoutNews(db, ana, { projectId, cursor: null, limit: 5 }, NOW),
      ).resolves.toBeNull();
    }
  });

  it("lets a viewer read and change nothing, and a stranger neither", async () => {
    const { read, answer, db, projectId } = await setup();
    expect((await read("vi")).canChange).toBe(false);
    await expect(answer("vi")).rejects.toThrow();
    await expect(
      saveScoutLook(db, personGrant("vi"), projectId, LOOK, NOW),
    ).rejects.toThrow();
    await expect(read("eve")).rejects.toThrow();
    await expect(
      stopScout(db, personGrant("eve"), projectId),
    ).rejects.toThrow();
  });
});

describe("who said yes", () => {
  it("is the person's own note, in our words for what they asked", async () => {
    const { read, answer, db, projectId, key } = await setup();
    await answer("ana");
    expect((await read("bo")).answers).toEqual([
      {
        key,
        kind: "buyer",
        title: "Lobby mural painting",
        organization: "Test Water Authority",
        askedOn: "2026-12-01",
        said: "yes",
        answeredOn: "2026-12-11",
        note: null,
        share: false,
        mine: false,
      },
    ]);
    await forgetScoutAnswer(db, personGrant("bo"), projectId, key);
    expect((await read()).answers).toHaveLength(1);
    await forgetScoutAnswer(db, personGrant("ana"), projectId, key);
    expect((await read()).answers).toEqual([]);
  });

  it("refuses something never listed, and days that can't be right", async () => {
    const { answer, db, ana, projectId } = await setup();
    await expect(
      saveScoutAnswer(db, ana, projectId, said("buyer:made-up"), NOW, sources),
    ).rejects.toMatchObject({ code: "not-found" });
    await expect(
      answer("ana", { askedOn: "2027-01-02", said: null, answeredOn: null }),
    ).rejects.toMatchObject({ code: "invalid" });
    await expect(
      answer("ana", { askedOn: "2020-01-02" }),
    ).rejects.toMatchObject({ code: "invalid" });
  });

  it("can still be answered after its opening is gone", async () => {
    const { answer, read, db, ana, projectId, key } = await setup();
    await answer("ana", { said: null, answeredOn: null });
    await stopScout(db, ana, projectId);
    await answer("ana");
    const view = await read();
    expect(view).toMatchObject({ look: null, openings: [] });
    expect(view.answers).toMatchObject([{ key, said: "yes" }]);
  });

  it("counts for others only from five different people who each said so", async () => {
    const { start, answer, read, key, projectId, db } = await setup();
    const days = ["02", "05", "11", "21", "25"];
    for (const [index, day] of days.entries()) {
      const uid = `person-${index}`;
      const id = await start(uid);
      await saveScoutLook(db, personGrant(uid), id, LOOK, NOW);
      if (index === 4) {
        // Four people, one of them for two projects, is still four.
        const again = await start("person-0");
        await saveScoutLook(db, personGrant("person-0"), again, LOOK, NOW);
        await answer("person-0", { share: true }, again);
        await answer(uid, { answeredOn: `2026-12-${day}` }, id);
        expect((await read("ana", projectId)).others).toEqual({});
      }
      await answer(
        uid,
        {
          share: true,
          answeredOn: `2026-12-${day}`,
          said: index % 2 ? "no" : "yes",
        },
        id,
      );
    }
    const { others } = await read("ana", projectId);
    expect(others[key]).toMatchObject({ people: 5, yes: 3 });
    expect(JSON.stringify(others)).not.toMatch(/person-/u);
  });

  it("never lets a key say yes to sharing", async () => {
    const { db, projectId, key } = await setup();
    const { token } = await mintAgentKey(
      db,
      "ana",
      { label: "ChatGPT", scopes: ["read", "record"], projectIds: null },
      NOW,
    );
    const agent = (await verifyAgentKey(db, token, NOW))!;
    await expect(
      saveScoutAnswer(
        db,
        agent,
        projectId,
        said(key, { share: true }),
        NOW,
        sources,
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
    await saveScoutAnswer(db, agent, projectId, said(key), NOW, sources);
  });
});

describe("what is left behind", () => {
  it("is nothing when the project is deleted", async () => {
    const { values, answer, db, ana, projectId } = await setup();
    await answer("ana");
    await deleteProject(db, ana, projectId);
    expect(kept(values, RECORD_COLLECTIONS.scouts)).toEqual([]);
    expect(kept(values, RECORD_COLLECTIONS.scoutAnswers)).toEqual([]);
  });

  it("is nothing of a person whose account goes", () => {
    const links = ACCOUNT_LINKS.map(({ collection }) => collection);
    expect(links).toContain(RECORD_COLLECTIONS.scoutAnswers);
    expect(links).toContain(RECORD_COLLECTIONS.eventCalls);
  });
});

describe("a team's results", () => {
  it("go to its owner with no one's name, and to nobody else", async () => {
    const { db, seed, answer, projectId, ana } = await setup();
    const joinedAt = NOW.toISOString();
    seed("teams/t1", {
      id: "t1",
      name: "Program",
      createdBy: "ana",
      createdAt: joinedAt,
    });
    for (const [uid, role] of [
      ["ana", "owner"],
      ["bo", "member"],
    ]) {
      seed(`teamMembers/t1_${uid}`, { teamId: "t1", uid, role, joinedAt });
    }
    seed(`recordTeamLinks/${projectId}`, {
      projectId,
      teamId: "t1",
      linkedAt: joinedAt,
      granted: [],
    });
    await answer("bo");
    const csv = await teamResultsCsv(db, ana, "t1", NOW);
    expect(csv).toContain(
      '"Lobby mural painting","Test Water Authority","2026-12-01","yes","2026-12-11","10"',
    );
    expect(csv).not.toMatch(/"bo"/u);
    await expect(
      teamResultsCsv(db, personGrant("bo"), "t1", NOW),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      teamResultsCsv(db, personGrant("eve"), "t1", NOW),
    ).rejects.toMatchObject({ code: "not-found" });
  });
});
