import type { Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { ActorGrant } from "@/projectRecord/core";

/**
 * People outside the team: proof any agent can verify without asking. Real
 * emulator, real stores.
 */

let db: Firestore;
let store: typeof import("@/projectRecord/store");
let proofStore: typeof import("@/projectRecord/proofStore");

const ANA = "out-ana";
const BEN = "out-ben";
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 7, 12, minutes));
const gate = process.env["PUBLIC_PROFILES_OPEN"];

beforeAll(async () => {
  process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"] = "1";
  process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"] = "demo-buffalo-record";
  store = await import("@/projectRecord/store");
  proofStore = await import("@/projectRecord/proofStore");
  ({ adminDb: db } = await import("@/services/firebaseAdmin"));
});

afterAll(() => {
  if (gate === undefined) {
    delete process.env["PUBLIC_PROFILES_OPEN"];
  } else {
    process.env["PUBLIC_PROFILES_OPEN"] = gate;
  }
});

async function kit(id: string) {
  const ana = store.personGrant(ANA);
  const project = await store.createProject(
    db,
    ana,
    { id, name: "Kit", line: "A home kit", status: "active" },
    at(0),
  );
  await store.changeProjectMembers(
    db,
    ana,
    project.id,
    { add: { [BEN]: "owner" } },
    at(0),
  );
  return project;
}

async function agentOf(holder: string) {
  const { token } = await store.mintAgentKey(
    db,
    holder,
    { label: "koda", scopes: ["read", "record", "loops"], projectIds: null },
    at(0),
  );
  const grant = await store.verifyAgentKey(db, token, at(0));
  if (!grant) {
    throw new Error("key did not verify");
  }
  return grant;
}

describe("proof", () => {
  it("is nothing while private or with public pages closed, and then exactly what public sources and owners published show", async () => {
    const ana = store.personGrant(ANA);
    const project = await kit(`proof-${Date.now().toString(36)}`);
    const site = await store.attachSource(
      db,
      ana,
      project.id,
      {
        kind: "site",
        ref: `https://${project.id}.example`,
        countsPublicly: true,
      },
      at(1),
    );
    const repo = await store.attachSource(
      db,
      ana,
      project.id,
      {
        kind: "repo",
        ref: `https://github.com/ana/${project.id}`,
        countsPublicly: false,
      },
      at(1),
    );
    const koda = await agentOf(ANA);
    await store.recordEvents(
      db,
      koda,
      project.id,
      [
        // An agent naming the public site is still only the agent's word.
        {
          clientId: "d",
          kind: "deploy",
          title: "Agent says v1 live",
          sourceId: site.id,
        },
        {
          clientId: "c",
          kind: "commit",
          title: "Fix checkout",
          sourceId: repo.id,
        },
        {
          clientId: "s",
          kind: "check",
          title: "Competitors",
          sourceId: site.id,
          data: { name: "competitors", result: "pass", simulated: true },
        },
        { clientId: "n", kind: "note", title: "Musing" },
      ],
      at(2),
    );

    process.env["PUBLIC_PROFILES_OPEN"] = "true";
    expect(await proofStore.readPublicProof(db, project.id, at(3))).toBeNull();
    const preview = await proofStore.readProofPreview(
      db,
      ana,
      project.id,
      at(3),
    );
    expect(preview).toMatchObject({
      shown: false,
      hiddenBecause: expect.stringContaining("private"),
      withheld: [
        { reason: "private-source", count: 1 },
        { reason: "simulated", count: 1 },
        // The note, and the agent's deploy naming the public site.
        { reason: "unpublished", count: 2 },
      ],
    });

    const fresh = await store.readBrief(db, ana, project.id, at(4));
    await store.updateProject(
      db,
      ana,
      project.id,
      { expectedRevision: fresh.project.revision, visibility: "public" },
      at(4),
    );
    // Public now, but only the agent has claimed a deploy: no stage from it.
    const claimed = await proofStore.readPublicProof(db, project.id, at(5));
    expect(claimed?.statement.stage).toBe("idea");
    expect(claimed?.statement.evidence).toEqual([]);

    // The site's own adapter reports the deploy: that one counts.
    const siteAdapter: ActorGrant = {
      actor: { kind: "source", sourceId: site.id, adapter: "site" },
      principalId: ANA,
      scopes: ["record"],
      projectIds: null,
    };
    await store.recordEvents(
      db,
      siteAdapter,
      project.id,
      [{ clientId: "sd", kind: "deploy", title: "v1 live", sourceId: site.id }],
      at(5),
    );
    const proof = await proofStore.readPublicProof(db, project.id, at(5));
    expect(proof?.statement.stage).toBe("live");
    expect(proof?.statement.evidence.map((e) => [e.kind, e.from])).toEqual([
      ["deploy", "source"],
    ]);
    expect(
      await proofStore.findPublicProjectByAddress(
        db,
        "site",
        `${project.id}.example`,
      ),
    ).toBe(project.id);
    // A source the owners keep private never leads to the project.
    expect(
      await proofStore.findPublicProjectByAddress(
        db,
        "repo",
        `https://github.com/ana/${project.id}`,
      ),
    ).toBeNull();

    process.env["PUBLIC_PROFILES_OPEN"] = "false";
    expect(await proofStore.readPublicProof(db, project.id, at(6))).toBeNull();
    // Nobody outside the project reads the preview.
    await expect(
      proofStore.readProofPreview(
        db,
        store.personGrant("stranger"),
        project.id,
        at(6),
      ),
    ).rejects.toMatchObject({ code: "not-found" });
  });
});
