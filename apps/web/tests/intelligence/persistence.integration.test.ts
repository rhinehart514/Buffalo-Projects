import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { POST as discoverPost } from "../../app/api/intelligence/discover/route";
import { POST as workspacePost } from "../../app/api/intelligence/workspace/route";
import { POST as refreshPost } from "../../app/api/intelligence/workspace/refresh/route";
import { GET as exportGet } from "../../app/api/intelligence/workspace/export/route";
import { GET as operatorGet } from "../../app/api/intelligence/operator/route";
import { GET as cronGet } from "../../app/api/cron/intelligence-watches/route";

import { addDays, calendarDay } from "@/time/buffaloDate";
import { BUILDING_ACCOUNT_LINKS } from "@/building/privacy";
import { BuildConflict, BuildForbidden } from "@/lib/operationErrors";
import { discover } from "@/intelligence/discover";
import { stateHash } from "@/intelligence/identity";
import { createKnowledgeStore } from "@/intelligence/knowledgeStore";
import { createIntelligenceRuntime } from "@/intelligence/runtime";
import { createPublicCorpusReader } from "@/intelligence/sources";
import { createIntelligenceStore } from "@/intelligence/store";
import {
  fixtureReader,
  fixtureRecord,
  fixtureTime,
} from "@/intelligence/tests/fixtures";
import { applyDiscovery } from "@/intelligence/workspace";
import {
  workspaceCommandSchema,
  workspaceSchema,
} from "@/intelligence/workspaceContracts";
import { askCommandSchema } from "@/projectAsks/contracts";
import { executeAsk } from "@/projectAsks/service";
import { deleteAccountData } from "@/builders/deletion";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";

const prefix = `intelligence-${randomUUID()}`;
const owner = `${prefix}-owner`;
const other = `${prefix}-other`;
const deletion = `${prefix}-deletion`;
const users = [owner, other, deletion];
const sourceId = `${prefix}-source`;
const tokens = new Map<string, string>();
const store = createIntelligenceStore(adminDb, () => fixtureTime);
const runtime = createIntelligenceRuntime({
  store,
  reader: fixtureReader(),
  now: () => fixtureTime,
});
const workspaceRef = (uid: string) =>
  adminDb
    .collection("builders")
    .doc(uid)
    .collection("intelligenceWorkspaces")
    .doc("state");
const responseWorkspace = z.object({ workspace: workspaceSchema });

function request<Body>(path: string, uid: string | null = null, body?: Body) {
  const headers = new Headers({
    "Content-Type": "application/json",
    "X-Forwarded-For": "127.0.0.1",
  });
  if (uid) {
    headers.set("Authorization", `Bearer ${tokens.get(uid) ?? "missing"}`);
  }
  return new Request(`http://localhost${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers,
    body: body === undefined ? null : JSON.stringify(body),
  });
}
function save(expectedRevision: number, text = "CAD hardware fabrication") {
  return workspaceCommandSchema.parse({
    action: "save",
    expectedRevision,
    request: text,
  });
}

beforeAll(async () => {
  vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "1");
  vi.stubEnv("BUFFALO_INTELLIGENCE_CRON_ENABLED", "0");
  vi.stubEnv("BUFFALO_JEV_SHADOW_ENABLED", "0");
  for (const uid of users) {
    await adminAuth.createUser({
      uid,
      email: `${uid}@fixture.invalid`,
      emailVerified: true,
    });
    await adminDb
      .collection("builders")
      .doc(uid)
      .set({
        uid,
        name: "Synthetic integration account",
        handle: uid,
        email: `${uid}@fixture.invalid`,
        status: "active",
        privacy: "private",
        tags: [],
        track: "builder",
        mode: "solo",
        createdAt: new Date(),
        lastActiveAt: new Date(),
      });
    const token = await adminAuth.createCustomToken(uid);
    const response = await fetch(
      "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=emulator",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, returnSecureToken: true }),
      },
    );
    if (!response.ok) {
      throw new Error("Isolated emulator sign-in failed");
    }
    tokens.set(
      uid,
      z.object({ idToken: z.string() }).parse(await response.json()).idToken,
    );
  }
});
afterAll(async () => {
  vi.unstubAllEnvs();
  for (const uid of users) {
    for (const link of BUILDING_ACCOUNT_LINKS) {
      for (const field of link.fields) {
        const documents = await adminDb
          .collection(link.collection)
          .where(field, "==", uid)
          .get();
        for (const document of documents.docs) {
          await adminDb.recursiveDelete(document.ref);
        }
      }
    }
    await adminDb.recursiveDelete(adminDb.collection("builders").doc(uid));
    await adminAuth.deleteUser(uid);
  }
  await adminDb.recursiveDelete(
    adminDb.collection("intelligenceSourceState").doc(stateHash(sourceId)),
  );
});

describe.sequential(
  "intelligence with real Auth, HTTP handlers and Firestore transactions",
  () => {
    it("keeps all new routes disabled unless explicitly enabled", async () => {
      vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "0");
      expect(
        (
          await workspacePost(
            request("/api/intelligence/workspace", owner, save(0)),
          )
        ).status,
      ).toBe(404);
      expect(
        (
          await discoverPost(
            request("/api/intelligence/discover", null, { request: "CAD" }),
          )
        ).status,
      ).toBe(404);
      vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "1");
      expect((await workspaceRef(owner).get()).exists).toBe(false);
    });
    it("rejects anonymous writes and owner injection through the real route", async () => {
      expect(
        (
          await workspacePost(
            request("/api/intelligence/workspace", null, save(0)),
          )
        ).status,
      ).toBe(401);
      expect(
        (
          await workspacePost(
            request("/api/intelligence/workspace", owner, {
              ...save(0),
              ownerId: other,
            }),
          )
        ).status,
      ).toBe(400);
      expect((await workspaceRef(other).get()).exists).toBe(false);
    });
    it("persists an explicit private intent and returns no-store responses", async () => {
      const response = await workspacePost(
        request("/api/intelligence/workspace", owner, save(0)),
      );
      expect(response.status).toBe(200);
      expect(response.headers.get("Cache-Control")).toContain("no-store");
      const state = responseWorkspace.parse(await response.json()).workspace;
      expect(state.ownerId).toBe(owner);
      expect(state.revision).toBe(1);
      expect(state.intents[0]?.allowExternalProcessing).toBe(false);
      expect((await store.read(other)).intents).toEqual([]);
    });
    it("permits exactly one competing write at a revision", async () => {
      const state = await store.read(owner);
      const writes = await Promise.allSettled([
        runtime.command(owner, save(state.revision, "Manufacturing")),
        runtime.command(owner, save(state.revision, "Fabrication")),
      ]);
      expect(
        writes.filter((result) => result.status === "fulfilled"),
      ).toHaveLength(1);
      expect(
        writes.filter((result) => result.status === "rejected")[0],
      ).toMatchObject({ reason: expect.any(BuildConflict) });
      expect((await store.read(owner)).revision).toBe(state.revision + 1);
    });
    it("maps stale HTTP writes to conflict without losing the saved record", async () => {
      const state = await store.read(owner);
      expect(
        (
          await workspacePost(
            request(
              "/api/intelligence/workspace",
              owner,
              save(0, "Old network retry"),
            ),
          )
        ).status,
      ).toBe(409);
      expect(await store.read(owner)).toEqual(state);
    });
    it("stores idempotent reference-only matches, not copies of published text", async () => {
      const state = await store.read(owner);
      const intent = state.intents[0]!;
      await runtime.refresh(owner, state.revision, intent.id);
      const matched = await store.read(owner);
      expect(matched.receipts.length).toBeGreaterThan(0);
      expect(JSON.stringify(matched.receipts)).not.toContain(
        "Synthetic fixture organization",
      );
      expect(JSON.stringify(matched.receipts)).not.toContain(
        "sensor enclosure",
      );
      await runtime.refresh(owner, matched.revision, intent.id);
      expect((await store.read(owner)).receipts).toEqual(matched.receipts);
      expect(
        (await runtime.view(owner)).items.some(
          (item) => item.availability === "current",
        ),
      ).toBe(true);
    });
    it("deduplicates outcome retries even after the workspace revision advances", async () => {
      const state = await store.read(owner);
      const command = {
        action: "outcome",
        expectedRevision: state.revision,
        eventId: `${prefix}-outcome`,
        receiptId: state.receipts[0]!.id,
        outcome: "saved",
      } as const;
      const first = await runtime.command(owner, command);
      expect(await runtime.command(owner, command)).toEqual(first);
      expect((await store.read(owner)).outcomes).toHaveLength(1);
      expect(first.outcomes[0]?.evidence).toBe("self_reported");
    });
    it("does not grant another owner access to an intent or receipt", async () => {
      const state = await store.read(owner);
      await expect(
        runtime.refresh(other, 0, state.intents[0]!.id),
      ).rejects.toBeInstanceOf(BuildForbidden);
      await expect(
        runtime.command(other, {
          action: "outcome",
          expectedRevision: 0,
          eventId: `${prefix}-foreign`,
          receiptId: state.receipts[0]!.id,
          outcome: "attended",
        }),
      ).rejects.toBeInstanceOf(BuildForbidden);
    });
    it("rejects provider shadow requests and operator controls for ordinary accounts", async () => {
      const state = await store.read(owner);
      expect(
        (
          await refreshPost(
            request("/api/intelligence/workspace/refresh", owner, {
              expectedRevision: state.revision,
              intentId: state.intents[0]!.id,
              shadow: true,
            }),
          )
        ).status,
      ).toBe(403);
      expect(
        (await operatorGet(request("/api/intelligence/operator", owner)))
          .status,
      ).toBe(403);
    });
    it("exports the current owner's retained context only", async () => {
      const response = await exportGet(
        request("/api/intelligence/workspace/export", owner),
      );
      expect(response.status).toBe(200);
      const text = await response.text();
      expect(text).toContain(owner);
      expect(text).not.toContain(other);
      expect(text).toContain("self_reported");
    });
    it("suppresses a real published ask after its source Project becomes private", async () => {
      const project = { ownerId: owner, projectId: `${prefix}-project` };
      const ref = adminDb
        .collection("builders")
        .doc(owner)
        .collection("projects")
        .doc(project.projectId);
      await ref.set({
        id: project.projectId,
        builderId: owner,
        title: "Synthetic CAD prototype",
        description: "Integration fixture",
        privacy: "public",
        collaboratorIds: [],
        coOwnerIds: [],
        createdAt: new Date(),
        lastActiveAt: new Date(),
      });
      const draft = await executeAsk(
        owner,
        askCommandSchema.parse({
          action: "save",
          id: `${prefix}-ask`,
          expectedRevision: 0,
          projectId: project.projectId,
          kind: "need",
          title: "CAD enclosure fabrication",
          text: "Need CAD enclosure fabrication help",
          reach: null,
          expiresOn: addDays(calendarDay(new Date()), 30),
        }),
      );
      await executeAsk(
        owner,
        askCommandSchema.parse({
          action: "publish",
          id: draft.id,
          expectedRevision: draft.revision,
          approveExactContent: true,
        }),
      );
      const reader = createPublicCorpusReader();
      const record = (await reader.read(new Date())).records.find(
        (item) => item.kind === "ask" && item.domainId === draft.id,
      );
      expect(record).toBeDefined();
      const state = await store.read(owner);
      const result = await discover(
        { request: "CAD enclosure fabrication" },
        { reader, mode: "baseline" },
      );
      expect(
        result.matches.some((match) => match.record.domainId === draft.id),
      ).toBe(true);
      await store.update(owner, state.revision, (current) =>
        applyDiscovery(current, current.intents[0]!.id, result, new Date()),
      );
      await ref.update({ privacy: "private" });
      expect(await reader.revalidate(record!, new Date())).toBeNull();
      const view = await createIntelligenceRuntime({ reader, store }).view(
        owner,
      );
      expect(
        view.items.find((item) => item.receipt.recordId === record!.id)
          ?.availability,
      ).toBe("unavailable");
      expect(JSON.stringify(view)).not.toContain(
        "Need CAD enclosure fabrication help",
      );
    });
    it("refuses suspended/deleting accounts inside the storage transaction", async () => {
      for (const status of ["suspended", "deleting"]) {
        await adminDb.collection("builders").doc(owner).update({ status });
        await expect(store.read(owner)).rejects.toBeInstanceOf(BuildForbidden);
        await expect(runtime.command(owner, save(0))).rejects.toBeInstanceOf(
          BuildForbidden,
        );
      }
      await adminDb
        .collection("builders")
        .doc(owner)
        .update({ status: "active" });
    });
    it("defers due work without changing content revision or recreating missing state", async () => {
      const state = await store.read(owner);
      await workspaceRef(owner).update({
        nextDueAt: "2026-01-01T00:00:00.000Z",
      });
      expect(await store.due(fixtureTime, 5)).toContain(owner);
      await store.defer(owner, new Date("2027-01-01T00:00:00.000Z"));
      expect(await store.due(fixtureTime, 5)).not.toContain(owner);
      expect((await store.read(owner)).revision).toBe(state.revision);
      expect((await workspaceRef(other).get()).exists).toBe(false);
      await store.defer(other, fixtureTime);
      expect((await workspaceRef(other).get()).exists).toBe(false);
    });
    it("keeps cron disabled and checks exact authorization when enabled", async () => {
      expect(
        (await cronGet(request("/api/cron/intelligence-watches"))).status,
      ).toBe(404);
      vi.stubEnv("BUFFALO_INTELLIGENCE_CRON_ENABLED", "1");
      vi.stubEnv("CRON_SECRET", "isolated-fixture-secret");
      expect(
        (await cronGet(request("/api/cron/intelligence-watches"))).status,
      ).toBe(401);
      await workspaceRef(owner).update({
        nextDueAt: "2026-01-01T00:00:00.000Z",
      });
      const authorized = new Request(
        "http://localhost/api/cron/intelligence-watches",
        { headers: { Authorization: "Bearer isolated-fixture-secret" } },
      );
      const response = await cronGet(authorized);
      expect(response.status).toBe(200);
      const report = z
        .object({
          completed: z.number(),
          paidCalls: z.literal(0),
          delivery: z.literal("private_in_app_only"),
        })
        .parse(await response.json());
      expect(report.completed).toBeGreaterThan(0);
      expect(
        (await store.read(owner)).intents.some(
          (intent) => intent.checkedAt !== null,
        ),
      ).toBe(true);
      vi.stubEnv("BUFFALO_INTELLIGENCE_CRON_ENABLED", "0");
    });
    it("clears all private retained context but cannot reset the external budget", async () => {
      const state = await store.read(owner);
      await store.update(owner, state.revision, (current) => ({
        ...current,
        revision: current.revision + 1,
        externalBudget: { day: "2026-09-22", reserved: 7 },
      }));
      const current = await store.read(owner);
      const cleared = await runtime.command(owner, {
        action: "clear",
        expectedRevision: current.revision,
      });
      expect(cleared.intents).toEqual([]);
      expect(cleared.receipts).toEqual([]);
      expect(cleared.outcomes).toEqual([]);
      expect(cleared.seen).toEqual([]);
      expect(cleared.externalBudget.reserved).toBe(7);
    });
    it("participates in the existing account-deletion lifecycle without orphaning nested state", async () => {
      await runtime.command(deletion, save(0, "Private deletion fixture"));
      await runtime.command(other, save(0, "Preserve other account"));
      const result = await deleteAccountData(
        deletion,
        deletion,
        async () => [],
      );
      expect(result.firestoreDocumentsDeleted).toBeGreaterThanOrEqual(2);
      expect((await workspaceRef(deletion).get()).exists).toBe(false);
      expect(
        (await adminDb.collection("builders").doc(deletion).get()).exists,
      ).toBe(false);
      expect((await store.read(other)).intents[0]?.request).toBe(
        "Preserve other account",
      );
      await expect(store.read(deletion)).rejects.toBeInstanceOf(BuildForbidden);
    });
    it("performs a real dry-run and idempotent source-history transaction without copying content", async () => {
      const knowledge = createKnowledgeStore(adminDb);
      const record = fixtureRecord({
        kind: "job",
        domainId: `${prefix}-job`,
        requiresRevalidation: false,
        evidence: [
          {
            sourceId,
            name: "Synthetic source",
            url: "https://fixture.invalid/source",
            observedAt: "2026-09-21T00:00:00.000Z",
            state: "observed",
          },
        ],
      });
      const run = {
        sourceId,
        runId: `${prefix}-run-1`,
        projectedAt: fixtureTime.toISOString(),
        status: "complete" as const,
        records: [record],
      };
      const ref = adminDb
        .collection("intelligenceSourceState")
        .doc(stateHash(sourceId));
      expect((await knowledge.record(run)).dryRun).toBe(true);
      expect((await ref.get()).exists).toBe(false);
      expect((await knowledge.record(run, false)).changes).toBe(1);
      expect((await knowledge.record(run, false)).replay).toBe(true);
      expect(
        (
          await knowledge.record(
            {
              ...run,
              runId: `${prefix}-run-2`,
              projectedAt: "2026-09-22T16:00:00.000Z",
              status: "partial",
              records: [],
            },
            false,
          )
        ).changes,
      ).toBe(0);
      expect(
        (
          await knowledge.record(
            {
              ...run,
              runId: `${prefix}-run-3`,
              projectedAt: "2026-09-22T17:00:00.000Z",
              records: [],
            },
            false,
          )
        ).changes,
      ).toBe(1);
      const history = await knowledge.changes(sourceId);
      expect(history.records).toHaveLength(3);
      expect(JSON.stringify(history)).not.toContain("sensor enclosure");
      expect(JSON.stringify(history)).not.toContain(owner);
    });
    it("the public HTTP adapter returns baseline results without retaining the request", async () => {
      const response = await discoverPost(
        request("/api/intelligence/discover", null, {
          request: "CAD manufacturing hardware",
          allowExternalProcessing: true,
        }),
      );
      expect(response.status).toBe(200);
      const result = z
        .object({
          mode: z.literal("baseline"),
          provider: z.object({ calls: z.literal(0) }),
        })
        .parse(await response.json());
      expect(result.provider.calls).toBe(0);
      expect((await store.read(owner)).intents).toEqual([]);
    });
  },
);
