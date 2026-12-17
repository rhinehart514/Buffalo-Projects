import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { handoffCreateSchema, type EventInput } from "@buffalo/schema";

import { changeRules } from "@/projectRecord/handoffRulesAsks";
import {
  createHandoff,
  listProjectHandoffs,
  readHandoff,
} from "@/projectRecord/handoffStore";
import {
  attachSource,
  changeProjectMembers,
  createProject,
  mintAgentKey,
  personGrant,
  recordEvents,
  sourceAdapterGrant,
  verifyAgentKey,
} from "@/projectRecord/store";

/**
 * Rules and routes on real Firestore (12/17): the site-down rule opens its
 * ask inside the site reader's own write transaction (reads before writes,
 * the routes' `in` query), and a confirmed route picks who.
 */

let db: Firestore;
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 17, 12, minutes));
const ana = personGrant("hr-ana");

beforeAll(() => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-handoff-rules"),
  );
});
afterAll(async () => {
  await db.terminate();
});

function check(pass: boolean, minutes: number, sourceId: string): EventInput {
  return {
    clientId: `site:${pass ? "pass" : "fail"}:${minutes}`,
    kind: "check",
    title: pass ? "Site answers: 200" : "Site answers: no answer",
    sourceId,
    at: at(minutes).toISOString(),
    data: { name: "Site answers", result: pass ? "pass" : "fail" },
  } as EventInput;
}

describe("handoff rules on Firestore", () => {
  it("opens one routed ask from a failing site check and closes it when the site answers", async () => {
    const project = await createProject(
      db,
      ana,
      { name: "Rules", line: "", status: "active" },
      at(0),
    );
    await changeProjectMembers(
      db,
      ana,
      project.id,
      { add: { "hr-bo": "owner" } },
      at(0),
    );
    const site = await attachSource(
      db,
      ana,
      project.id,
      { kind: "site", ref: "https://rules.example", countsPublicly: false },
      at(0),
    );
    const { key, token } = await mintAgentKey(
      db,
      "hr-bo",
      { label: "koda", scopes: ["read", "record"], projectIds: null },
      at(0),
    );
    await changeRules(
      db,
      ana,
      project.id,
      { rule: "site-down", on: true },
      at(0),
    );
    await changeRules(
      db,
      ana,
      project.id,
      {
        route: {
          kind: "check",
          to: { kind: "agent", keyId: key.id },
          scope: "project",
        },
      },
      at(0),
    );
    const reader = sourceAdapterGrant("hr-ana", project.id, site.id, "site");
    await recordEvents(
      db,
      reader,
      project.id,
      [check(false, 1, site.id)],
      at(1),
    );
    await recordEvents(
      db,
      reader,
      project.id,
      [check(false, 2, site.id)],
      at(2),
    );
    const listed = await listProjectHandoffs(db, ana, project.id, {
      openOnly: true,
    });
    const opened = listed.handoffs.filter((h) => h.rule?.id === "site-down");
    expect(opened).toHaveLength(1);
    expect(opened[0]?.to).toMatchObject({ kind: "agent", keyId: key.id });
    await recordEvents(
      db,
      reader,
      project.id,
      [check(true, 3, site.id)],
      at(3),
    );
    expect(await readHandoff(db, ana, opened[0]!.id, at(4))).toMatchObject({
      state: "completed",
      closedBy: "evidence",
    });
    // The same route picks who for an agent's ask with no to.
    const ari = (await verifyAgentKey(
      db,
      (
        await mintAgentKey(
          db,
          "hr-ana",
          { label: "ari", scopes: ["read", "record"], projectIds: null },
          at(0),
        )
      ).token,
      at(0),
    ))!;
    const routed = await createHandoff(
      db,
      ari,
      project.id,
      handoffCreateSchema.parse({
        clientId: "next",
        ask: "Check the site after the deploy",
        doneWhen: { kind: "check", sourceId: site.id },
      }),
      at(5),
    );
    expect(routed.to).toMatchObject({ kind: "agent", keyId: key.id });
    expect(token).toBeTruthy();
  });
});
