// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  type ScoutAnswerInput,
  scoutAnswerInputSchema,
  scoutLookSchema,
} from "./contracts";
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
import type { OpeningSources } from "@/openings/defineKind";
import type { StepRule } from "@/openings/steps/contracts";
import { RECORD_COLLECTIONS } from "@/projectRecord/collectionsStore";
import {
  createProject,
  deleteProject,
  mintAgentKey,
  personGrant,
  verifyAgentKey,
} from "@/projectRecord/store";
import type { Purchase } from "@/publicRecords/purchases";
import { listSellingPlaces } from "@/selling/catalog";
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
const sources: OpeningSources = {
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

describe("the plan to a first sale", () => {
  const from = (text: string) => ({
    text,
    source: {
      quote: `The page says ${text}`,
      url: "https://office.test/rules",
      checkedAt: "2026-12-20",
    },
  });
  const office = (over: Partial<StepRule>): StepRule => ({
    id: "register",
    title: "Register your kitchen",
    organization: "Test state office",
    products: ["home-food"],
    way: "home",
    effect: "do",
    place: null,
    after: [],
    who: null,
    cost: null,
    wait: { days: 112, means: "up-to", ...from("up to 16 weeks") },
    what: from("home makers register"),
    applyUrl: null,
    contacts: [],
    ...over,
  });
  const rules = [
    office({}),
    office({ id: "licence", title: "Get a licence", way: "kitchen" }),
  ];
  const places = listSellingPlaces("2026-12-25").filter(
    ({ kind, makes }) => kind === "kitchen" || makes.includes("food"),
  );
  const BREAD = scoutLookSchema.parse({
    making: "Sourdough",
    // Places aren't among what they asked to watch, and the plan has them.
    kinds: ["money"],
    product: "home-food",
    by: "2027-06-01",
  });
  const open = { ...sources, places };

  async function baking() {
    const made = await setup();
    const { db, ana, projectId } = made;
    await saveScoutLook(db, ana, projectId, BREAD, NOW);
    return {
      ...made,
      view: () => readScout(db, ana, projectId, NOW, open, rules),
      keep: (key: string, over: Partial<ScoutAnswerInput> = {}) =>
        saveScoutAnswer(db, ana, projectId, said(key, over), NOW, open, rules),
    };
  }

  it("is there once they say what they sell, with places and no kitchens to sell at", async () => {
    const { view, db, ana, projectId } = await baking();
    const { plan, openings } = await view();
    expect(plan).toMatchObject({ product: "home-food", by: "2027-06-01" });
    expect(plan?.next?.key).toBe("step:register");
    expect(openings.filter(({ kind }) => kind === "place")).toEqual([]);
    const listed = plan?.places.map(({ opening }) => opening.key);
    expect(listed).toContain("place:lexington-co-op");
    expect(listed).not.toContain("place:west-side-bazaar");
    expect(JSON.stringify(plan)).not.toContain('"mark"');
    // With no rules read there is no plan, never an empty one.
    const unruled = await readScout(db, ana, projectId, NOW, open, []);
    expect(unruled.plan).toBeNull();
  });

  it("keeps a no on a step only the plan lists, and shows the new plan at once", async () => {
    const { view, keep } = await baking();
    await keep("step:register", { said: "no", note: "They ask for a sink" });
    const { plan, answers } = await view();
    expect(answers).toMatchObject([
      {
        key: "step:register",
        kind: "step",
        title: "Register your kitchen",
        organization: "Test state office",
        note: "They ask for a sink",
      },
    ]);
    expect(plan?.ways[0]?.steps[0]).toMatchObject({
      state: "refused",
      note: "They ask for a sink",
    });
    expect(plan?.next?.key).toBe("step:licence");
    await expect(keep("step:made-up")).rejects.toMatchObject({
      code: "not-found",
    });
  });

  it("keeps a yes from a place, even after its page stops taking makers", async () => {
    const { view, keep, db, ana, projectId } = await baking();
    await keep("place:lexington-co-op");
    const { plan } = await view();
    expect(plan?.places[0]?.opening.key).toBe("place:lexington-co-op");
    expect(plan?.places[0]?.opening.facts[0]).toMatch(/^You’re booked/u);
    const later = await readScout(db, ana, projectId, NOW, sources, rules);
    expect(later.plan?.places).toMatchObject([
      { opening: { key: "place:lexington-co-op", title: "Lexington Co-op" } },
    ]);
  });

  it("still reads a look and an answer kept before there was a plan", async () => {
    const { db, projectId, ana, seed, view } = await setup().then((made) => ({
      ...made,
      view: () =>
        readScout(made.db, made.ana, made.projectId, NOW, open, rules),
    }));
    seed(`${RECORD_COLLECTIONS.scouts}/${projectId}`, {
      projectId,
      look: {
        making: "Murals",
        kinds: ["place"],
        goods: "art",
        eventWords: [],
        buyerWords: [],
      },
      updatedAt: NOW.toISOString(),
    });
    seed(`${RECORD_COLLECTIONS.scoutAnswers}/old`, {
      projectId,
      uid: "ana",
      key: "place:the-foundry",
      kind: "place",
      title: "The Foundry",
      organization: "The Foundry",
      askedOn: "2026-12-01",
      said: null,
      answeredOn: null,
      share: false,
      updatedAt: NOW.toISOString(),
    });
    expect(await view()).toMatchObject({
      look: { goods: "art", product: null, by: null },
      plan: null,
      answers: [{ key: "place:the-foundry", note: null }],
    });
    expect((await readScout(db, ana, projectId, NOW)).look).not.toBeNull();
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
