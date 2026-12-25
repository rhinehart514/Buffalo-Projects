import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  createFirestoreNetworkIdentityDeletionStore,
  revokeAndLeaveNetworkIdentities,
} from "@/account/networkIdentityDeletion";
import { postedJobRecordId } from "@/organizationRecord/postedJobs";
import { FirestoreOrganizationRepository } from "@/organizationRecord/repository";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "@/organizationRecord/testFixtures";
import { createOrganizationAdjustments } from "@/organizations/adjustments";
import { createAgentPosting } from "@/organizations/agentPosting";
import type { RoleSync } from "@/organizations/agentPostingContracts";
import { createOrganizationOfferings } from "@/organizations/offerings";
import {
  mintAgentKey,
  revokeAgentKey,
  verifyAgentKey,
} from "@/projectRecord/store";
import {
  agentPostingHolder,
  postingAgentsOf,
} from "@/teams/agentPostingHolder";
import { joinOrganizationTeam, leaveTeam } from "@/teams/store";

/**
 * The standing permission for an agent to keep an Organization's jobs, on the
 * real Firestore emulator: who may turn it on, what stops it, what a whole
 * list does, and undoing it.
 */

let db: Firestore;
let posting: ReturnType<typeof createAgentPosting>;
let run = 0;
let org = "";
let olive = "";
let ned = "";

beforeAll(() => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-agent-posting"),
  );
  db.settings({ ignoreUndefinedProperties: true });
  posting = createAgentPosting(agentPostingHolder(db), db);
});
afterAll(async () => {
  await db.terminate();
});

const person = (uid: string) => ({
  uid,
  email: `${uid}@lakesidediner.example`,
  emailVerified: true,
  isAdmin: false,
});

async function grant(organizationId: string, uid: string) {
  await db
    .doc(`organizationsV2/${organizationId}/grants/${uid}`)
    .set(organizationGrantFixture({ id: uid, organizationId, subjectId: uid }));
}

async function organization(id: string, name = "Lakeside Diner") {
  await db.doc(`organizationsV2/${id}`).set(
    organizationRecordFixture({
      id,
      slug: id.replace(":", "-"),
      displayName: name,
    }),
  );
}

let teamId = "";
beforeEach(async () => {
  run += 1;
  org = `organization:diner${run}`;
  olive = `olive${run}`;
  ned = `ned${run}`;
  await organization(org);
  await grant(org, olive);
  await grant(org, ned);
  ({ teamId } = await joinOrganizationTeam(
    { organizationId: org, name: "Lakeside Diner", uid: ned },
    { db },
  ));
  await joinOrganizationTeam(
    { organizationId: org, name: "Lakeside Diner", uid: olive },
    { db },
  );
});

async function key(
  holder: string,
  projectIds: string[] | null = null,
  label = "Claude",
) {
  const { key: made, token } = await mintAgentKey(
    db,
    holder,
    { label, scopes: ["read", "record"], projectIds },
    new Date(),
  );
  return { keyId: made.id, holderId: holder, token };
}

const job = (title: string, pay = "$19 an hour") => ({
  title,
  description: `${title}, five mornings a week.`,
  pay,
  apply: "jobs@lakesidediner.example",
});
const cook = job("Line Cook");
const host = job("Host");
const baker = job("Baker");
const list = (
  idempotencyKey: string,
  openings: RoleSync["openings"],
  rest: Partial<RoleSync> = {},
): RoleSync => ({ idempotencyKey, openings, ...rest });

async function switchedOn(holder = olive) {
  const agent = await key(holder);
  await posting.turn(org, person(holder), agent.keyId, true);
  return agent;
}

const offerings = () => createOrganizationOfferings(db);
const states = async () =>
  Object.fromEntries(
    (await offerings().posted(org)).map(({ offering, standing }) => [
      offering.title,
      standing.state,
    ]),
  );
const later = (days: number) => new Date(Date.now() + days * 86_400_000);

describe("who may turn it on, and what stops it", () => {
  it("is off until a person turns it on", async () => {
    const agent = await key(olive);
    await expect(posting.sync(org, agent, list("a", [cook]))).rejects.toThrow(
      /hasn’t let this agent/u,
    );
    expect(await states()).toEqual({});
    expect(await posting.mayPost(org, agent)).toBe(false);
  });

  it("won't switch on another person's key, a project-limited key, or for a stranger", async () => {
    const theirs = await key(ned);
    const limited = await key(olive, ["p1"]);
    await expect(
      posting.turn(org, person(olive), theirs.keyId, true),
    ).rejects.toThrow(/That agent can’t/u);
    await expect(
      posting.turn(org, person(olive), limited.keyId, true),
    ).rejects.toThrow(/That agent can’t/u);
    const stranger = await key(`stranger${run}`);
    await expect(
      posting.turn(org, person(`stranger${run}`), stranger.keyId, true),
    ).rejects.toThrow(/unavailable/u);
    expect(await postingAgentsOf(olive, db)).toEqual([]);
  });

  it("covers one Organization and one key: another's is refused", async () => {
    const agent = await switchedOn();
    const other = `organization:bakery${run}`;
    await organization(other, "Elm Bakery");
    await grant(other, ned);
    // Not their page at all.
    await expect(posting.sync(other, agent, list("a", [cook]))).rejects.toThrow(
      /unavailable/u,
    );
    // A teammate's key at the same page was never switched on.
    await expect(
      posting.sync(org, await key(ned), list("b", [cook])),
    ).rejects.toThrow(/hasn’t let/u);
    // A key can't borrow another's switch by naming its holder.
    await expect(
      posting.sync(org, { ...agent, holderId: ned }, list("c", [cook])),
    ).rejects.toThrow(/hasn’t let/u);
  });

  it("stops the moment it is turned off, the key is revoked, or the person leaves", async () => {
    const agent = await switchedOn();
    await posting.sync(org, agent, list("a", [cook]));
    // A teammate turns it off.
    await posting.turn(org, person(ned), agent.keyId, false);
    await expect(posting.sync(org, agent, list("b", [cook]))).rejects.toThrow(
      /hasn’t let/u,
    );

    await posting.turn(org, person(olive), agent.keyId, true);
    await revokeAgentKey(db, olive, agent.keyId, new Date());
    await expect(posting.sync(org, agent, list("c", [cook]))).rejects.toThrow(
      /hasn’t let/u,
    );
    expect(await verifyAgentKey(db, agent.token, new Date())).toBeNull();

    const second = await switchedOn();
    await leaveTeam(db, ned, teamId, olive);
    await expect(posting.sync(org, second, list("d", [cook]))).rejects.toThrow(
      /hasn’t let/u,
    );
    // Coming back doesn't turn it back on.
    await joinOrganizationTeam(
      { organizationId: org, name: "Lakeside Diner", uid: olive },
      { db, now: later(1) },
    );
    expect(await posting.mayPost(org, second)).toBe(false);
    expect((await posting.view(org, person(ned), [])).agents).toEqual([]);
  });

  it("stays off when revoked access is given back, with no team", async () => {
    const solo = `organization:solo${run}`;
    await organization(solo);
    await grant(solo, olive);
    const agent = await key(olive);
    await posting.turn(solo, person(olive), agent.keyId, true);
    expect(await posting.mayPost(solo, agent)).toBe(true);
    const repository = new FirestoreOrganizationRepository(db);
    await repository.revokeGrant(solo, olive, {
      actorId: "admin",
      reason: "test",
      requestId: `revoke-${run}`,
      expectedRevision: (await db.doc(`organizationsV2/${solo}`).get()).get(
        "revision",
      ),
      now: new Date(),
    });
    expect(await posting.mayPost(solo, agent)).toBe(false);
    // Given back.
    await db.doc(`organizationsV2/${solo}/grants/${olive}`).update({
      status: "active",
      revokedAt: null,
      revision: 3,
      updatedAt: new Date().toISOString(),
    });
    expect(await posting.mayPost(solo, agent)).toBe(false);
    await expect(posting.sync(solo, agent, list("a", [cook]))).rejects.toThrow(
      /hasn’t let/u,
    );
    await posting.turn(solo, person(olive), agent.keyId, true);
    expect(await posting.mayPost(solo, agent)).toBe(true);
  });

  it("stops when the grant is taken away", async () => {
    const agent = await switchedOn();
    await db.doc(`organizationsV2/${org}/grants/${olive}`).delete();
    await expect(posting.sync(org, agent, list("a", [cook]))).rejects.toThrow(
      /unavailable/u,
    );
  });

  it("refuses an employer that asked not to be listed", async () => {
    await organization(org, "Floe");
    const agent = await key(olive);
    await expect(
      posting.turn(org, person(olive), agent.keyId, true),
    ).rejects.toThrow(/asked us not to list/u);
  });
});

describe("a whole list", () => {
  it("posts, changes, fills, closes and reopens to match, and says so", async () => {
    const agent = await switchedOn();
    const first = await posting.sync(
      org,
      agent,
      list("1", [cook, host, baker]),
    );
    expect(first.posted.map(({ title }) => title)).toEqual([
      "Line Cook",
      "Host",
      "Baker",
    ]);
    expect(await states()).toEqual({
      "Line Cook": "live",
      Host: "live",
      Baker: "live",
    });
    const second = await posting.sync(
      org,
      agent,
      list("2", [
        { title: "line cook", pay: "$20 an hour" },
        { title: "Host" },
      ]),
    );
    expect(second.changed).toMatchObject([
      { title: "Line Cook", fields: ["pay"] },
    ]);
    expect(second.closed).toMatchObject([{ title: "Baker" }]);
    expect(second.unchanged).toBe(1);
    const third = await posting.sync(
      org,
      agent,
      list("3", [{ title: "Line Cook" }, { title: "Baker" }], {
        filled: ["Host"],
      }),
    );
    expect(third.filled).toMatchObject([{ title: "Host" }]);
    // What it closed by leaving it off is its own to put back.
    expect(third.reopened).toMatchObject([{ title: "Baker" }]);
    expect(await states()).toEqual({
      "Line Cook": "live",
      Host: "filled",
      Baker: "live",
    });
  });

  it("leaves down what a person took down, however stale the list", async () => {
    const agent = await switchedOn();
    const stale = [cook, host, baker];
    await posting.sync(org, agent, list("1", stale));
    const id = async (title: string) =>
      (await offerings().posted(org)).find(
        ({ offering }) => offering.title === title,
      )!.offering.id;
    // Filled on the page, closed on the page, and undone on the page.
    await createOrganizationAdjustments(db).answer(
      org,
      { kind: "team", subject: person(ned) },
      [
        {
          recordId: postedJobRecordId(org, await id("Host")),
          label: "Host",
          answer: "filled",
        },
      ],
    );
    const bakerId = await id("Baker");
    const stored = (await offerings().list(org, person(ned))).find(
      (offering) => offering.id === bakerId,
    )!;
    await offerings().mutate(org, person(ned), {
      action: "close",
      id: bakerId,
      expectedRevision: stored.revision,
    });
    const { changes } = await posting.view(org, person(ned), []);
    await posting.undo(
      org,
      person(ned),
      changes.find((c) => c.title === "Line Cook")!.id,
    );
    const again = await posting.sync(org, agent, list("2", stale));
    expect(again.reopened).toEqual([]);
    expect(again.posted).toEqual([]);
    expect(again.stayedDown.map(({ title }) => title)).toEqual([
      "Line Cook",
      "Host",
      "Baker",
    ]);
    expect(again.stayedDown[1]?.why).toMatch(/marked filled.*Still hiring/u);
    expect(await states()).toEqual({ Host: "filled" });
  });

  it("reopens only what this agent closed by leaving it off", async () => {
    const agent = await switchedOn();
    await posting.sync(org, agent, list("1", [cook, host]));
    await posting.sync(org, agent, list("2", [{ title: "Host" }]));
    const other = await switchedOn(ned);
    const theirs = await posting.sync(org, other, list("3", [cook, host]));
    expect(theirs.stayedDown.map(({ title }) => title)).toEqual(["Line Cook"]);
    const own = await posting.sync(org, agent, list("4", [cook, host]));
    expect(own.reopened.map(({ title }) => title)).toEqual(["Line Cook"]);
  });

  it("refuses what breaks a rule and leaves that job, and any it may be, alone", async () => {
    const agent = await switchedOn();
    await posting.sync(org, agent, list("1", [cook, host]));
    const bad = await posting.sync(
      org,
      agent,
      list("2", [
        { title: "Line Cook", pay: "competitive" },
        { title: "Head Host", description: "Door.", apply: "716-555-0100" },
      ]),
    );
    expect(bad.refused.map(({ job: name }) => name)).toEqual([
      "Line Cook",
      "Head Host",
    ]);
    expect(bad.refused[1]?.why).toMatch(/states no pay/u);
    expect(bad.kept.map(({ job: name }) => name)).toEqual(["Host"]);
    expect(bad.closed).toEqual([]);
    expect(await states()).toEqual({ "Line Cook": "live", Host: "live" });
    const small = await posting.sync(
      org,
      agent,
      list("3", [
        { title: "Line Cook" },
        { title: "Host" },
        { ...job("Dishwasher"), pay: undefined, underFourPeople: true },
      ]),
    );
    expect(small.posted).toMatchObject([{ title: "Dishwasher" }]);
  });

  it("won't wipe the page without the flag", async () => {
    const agent = await switchedOn();
    await posting.sync(org, agent, list("1", [cook, host, baker]));
    for (const [id, openings] of [
      ["2", []],
      ["3", [{ title: "Host" }]],
    ] as const) {
      const refused = await posting.sync(org, agent, list(id, [...openings]));
      expect(refused.applied).toBe(false);
      expect(refused.message).toMatch(/Nothing changed/u);
      expect(Object.values(await states())).toEqual(["live", "live", "live"]);
    }
    const allowed = await posting.sync(
      org,
      agent,
      list("2", [], { allowLargeDrop: true }),
    );
    expect(allowed.closed).toHaveLength(3);
    expect(await states()).toEqual({});
  });

  it("applies a repeated call once, and refuses the same key with another list", async () => {
    const agent = await switchedOn();
    const first = await posting.sync(org, agent, list("same", [cook]));
    const again = await posting.sync(org, agent, list("same", [cook]));
    expect(again).toEqual({ ...first, replayed: true });
    await expect(
      posting.sync(org, agent, list("same", [host])),
    ).rejects.toMatchObject({ status: 409 });
    expect(await states()).toEqual({ "Line Cook": "live" });
  });

  it("never doubles a job when two syncs land at once", async () => {
    const agent = await switchedOn();
    const other = await switchedOn(ned);
    const results = await Promise.all([
      posting.sync(org, agent, list("x", [cook, host])),
      posting.sync(org, other, list("y", [cook, host])),
      posting.sync(org, agent, list("x", [cook, host])),
    ]);
    const ids = results.flatMap(({ posted }) => posted.map(({ id }) => id));
    expect(new Set(ids).size).toBe(2);
    expect([results[0]?.replayed, results[2]?.replayed].sort()).toEqual([
      false,
      true,
    ]);
    const all = await db.collection(`organizationsV2/${org}/offerings`).get();
    expect(all.size).toBe(2);
  });

  it("leaves a teammate's draft a draft, and posts it when the list names it", async () => {
    const agent = await switchedOn();
    await offerings().mutate(org, person(ned), {
      action: "save",
      id: "draft-1",
      expectedRevision: 0,
      fields: {
        title: baker.title,
        description: baker.description,
        pay: baker.pay,
        kind: "job",
        audience: "",
        action: "Apply",
        url: null,
        applyEmail: baker.apply,
        deadline: null,
        maintainerId: null,
      },
    });
    const without = await posting.sync(org, agent, list("1", [cook]));
    expect(without.closed).toEqual([]);
    const named = await posting.sync(
      org,
      agent,
      list("2", [{ title: "Line Cook" }, { title: "Baker" }]),
    );
    expect(named.posted).toMatchObject([{ id: "draft-1" }]);
  });
});

describe("the team's record and undo", () => {
  it("names the agent on each change and puts any one back", async () => {
    const agent = await switchedOn();
    await posting.sync(org, agent, list("1", [cook, host]));
    await posting.sync(
      org,
      agent,
      list("2", [{ title: "Line Cook", pay: "$21 an hour" }], {
        filled: ["Host"],
      }),
    );
    const { changes } = await posting.view(org, person(ned), []);
    expect(changes.every(({ agentName }) => agentName === "Claude")).toBe(true);
    const of = (kind: string, title: string) =>
      changes.find((c) => c.kind === kind && c.title === title)!.id;
    // The posting of a job since changed can't be undone under the newer words.
    await expect(
      posting.undo(org, person(ned), of("posted", "Line Cook")),
    ).rejects.toMatchObject({ status: 409 });
    await posting.undo(org, person(ned), of("changed", "Line Cook"));
    await posting.undo(org, person(ned), of("filled", "Host"));
    expect(await states()).toEqual({ "Line Cook": "live", Host: "live" });
    expect(
      (await offerings().posted(org)).find(
        ({ offering }) => offering.title === "Line Cook",
      )?.offering.pay,
    ).toBe("$19 an hour");
    await posting.undo(org, person(ned), of("posted", "Host"));
    expect(await states()).toEqual({ "Line Cook": "live" });
    await expect(
      posting.undo(org, person(`stranger${run}`), changes[0]!.id),
    ).rejects.toThrow(/unavailable/u);
  });

  it.each(["revoked", "gone"])(
    "finds a deleted account's records when its grant is %s",
    async (how) => {
      const agent = await switchedOn();
      await posting.sync(org, agent, list("1", [cook]));
      const ref = db.doc(`organizationsV2/${org}/grants/${olive}`);
      await leaveTeam(db, ned, teamId, olive);
      await (how === "gone"
        ? ref.delete()
        : ref.update({
            status: "revoked",
            revokedAt: new Date().toISOString(),
          }));
      await revokeAndLeaveNetworkIdentities(olive, {
        store: createFirestoreNetworkIdentityDeletionStore(db),
      });
      const root = db.doc(`organizationsV2/${org}`);
      expect((await root.collection("agentPosting").get()).size).toBe(0);
      expect((await root.collection("agentSyncs").get()).size).toBe(1); // the turn
      const changes = (await root.collection("agentChanges").get()).docs;
      expect(changes.map((doc) => doc.get("holderId"))).toEqual([
        "deleted-account",
      ]);
      expect((await db.doc(`agentPostingPeople/${olive}`).get()).exists).toBe(
        false,
      );
    },
  );

  it("forgets a deleted account and keeps the jobs", async () => {
    const agent = await switchedOn();
    await posting.sync(org, agent, list("1", [cook]));
    await createFirestoreNetworkIdentityDeletionStore(db).forgetHistory(olive, [
      org,
    ]);
    const root = db.doc(`organizationsV2/${org}`);
    expect((await root.collection("agentPosting").get()).size).toBe(0);
    const stored = JSON.stringify([
      ...(await root.collection("agentChanges").get()).docs.map((d) =>
        d.data(),
      ),
      ...(await root.collection("agentSyncs").get()).docs.map((d) => d.data()),
    ]);
    expect(stored).not.toContain(olive);
    expect(stored).not.toContain(agent.keyId);
    expect(stored).not.toContain("Claude");
    expect(await states()).toEqual({ "Line Cook": "live" });
  });
});
