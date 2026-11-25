import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { POST as productionPost } from "../../app/api/building/production/route";
import { POST as cyclesPost } from "../../app/api/building/cycles/route";
import { POST as asksPost } from "../../app/api/building/asks/route";
import { GET as publicAsksGet } from "../../app/api/public/asks/route";

import { addDays, calendarDay, weekStart } from "@/time/buffaloDate";
import { BuildConflict, BuildForbidden } from "@/lib/operationErrors";
import { readBuildExport, BUILDING_ACCOUNT_LINKS } from "@/building/privacy";
import { cycleCommandSchema } from "@/buildCycles/contracts";
import { executeBuildCycle, listBuildCycles } from "@/buildCycles/service";
import { exhibitCommandSchema } from "@/exhibits/contracts";
import { executeExhibit, getPublicExhibit } from "@/exhibits/service";
import { askCommandSchema } from "@/projectAsks/contracts";
import { responseCommandSchema } from "@/exchanges/projectContracts";
import {
  executeResponse,
  listIncomingResponses,
  listProjectResponses,
} from "@/exchanges/projectStore";
import { askFingerprint } from "@/projectAsks/core";
import {
  executeAsk,
  getPublicAsk,
  listProjectAsks,
  listPublicAsks,
} from "@/projectAsks/service";
import { adminDb, adminAuth } from "@/services/firebaseAdmin";
import { productionCommandSchema } from "@/weeklyProduction/contracts";
import { executeProduction, getPublicOutput } from "@/weeklyProduction/service";

const prefix = `staged-${randomUUID()}`;
const owner = `${prefix}-owner`;
const collaborator = `${prefix}-member`;
const outsider = `${prefix}-outside`;
const coOwner = `${prefix}-coowner`;
const users = [owner, collaborator, outsider, coOwner];
const project = { ownerId: owner, projectId: `${prefix}-project` };
const projectRef = () =>
  adminDb
    .collection("builders")
    .doc(owner)
    .collection("projects")
    .doc(project.projectId);
const today = calendarDay(new Date());
const now = new Date().toISOString();
const tokens = new Map<string, string>();
const tokenSchema = z.object({ idToken: z.string() });

beforeAll(async () => {
  for (const uid of users) {
    await adminAuth.createUser({
      uid,
      email: `${uid}@fixture.invalid`,
      emailVerified: true,
    });
    if (uid === owner) {
      await adminAuth.setCustomUserClaims(uid, { admin: true });
    }
    await adminDb
      .collection("builders")
      .doc(uid)
      .set({
        uid,
        name: "Isolated test builder",
        handle: uid,
        email: `${uid}@fixture.invalid`,
        // The owner's page is public: a Project is open only where its page is.
        privacy: uid === owner ? "public" : "private",
        status: "active",
        tags: [],
        track: "builder",
        mode: "solo",
        createdAt: new Date(),
        lastActiveAt: new Date(),
      });
    const customToken = await adminAuth.createCustomToken(uid);
    const response = await fetch(
      `http://${process.env["FIREBASE_AUTH_EMULATOR_HOST"] ?? "127.0.0.1:9099"}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=emulator`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: customToken, returnSecureToken: true }),
      },
    );
    if (!response.ok) {
      throw new Error("Isolated emulator sign-in failed");
    }
    tokens.set(uid, tokenSchema.parse(await response.json()).idToken);
  }
  await projectRef().set({
    id: project.projectId,
    builderId: owner,
    title: "Fixture physical prototype",
    description: "Isolated fixture",
    privacy: "private",
    collaboratorIds: [collaborator],
    coOwnerIds: [],
    createdAt: new Date(),
    lastActiveAt: new Date(),
  });
});

afterAll(async () => {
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
});

function request(path: string, actorId: string | null, body: string) {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (actorId) {
    headers.set("Authorization", `Bearer ${tokens.get(actorId) ?? "missing"}`);
  }
  return new Request(`https://buffaloprojects.com${path}`, {
    method: "POST",
    headers,
    body,
  });
}

function outputCommand(id: string) {
  return productionCommandSchema.parse({
    action: "save",
    id,
    expectedRevision: 0,
    project,
    details: {
      week: weekStart(today),
      title: "Fixture output",
      result: "The prototype is usable by its intended tester.",
      qualifiedOn: today,
      artifactUrl: "https://example.org/artifact",
      artifactVersion: "fixture-v1",
      maintainer: "Fixture owner",
      shipment: {
        deliveryEvidenceUrl: "https://example.org/evidence",
        usableResult: true,
      },
      opened: null,
    },
  });
}

const words = {
  kind: "need" as const,
  title: "A prototype reviewer",
  text: "Looking for a prototype reviewer",
  reach: "Someone who has shipped hardware",
  expiresOn: addDays(today, 30),
};

function saveCommand(id: string, expectedRevision: number, change = {}) {
  return askCommandSchema.parse({
    action: "save",
    id,
    expectedRevision,
    projectId: project.projectId,
    ...words,
    ...change,
  });
}

function approve(id: string, expectedRevision: number) {
  return executeAsk(
    owner,
    askCommandSchema.parse({
      action: "publish",
      id,
      expectedRevision,
      approveExactContent: true,
    }),
  );
}

async function publishAsk() {
  const draft = await executeAsk(owner, saveCommand(`${prefix}-ask`, 0));
  await projectRef().update({ privacy: "public" });
  return approve(draft.id, draft.revision);
}

let publishedAskId = "";

describe.sequential(
  "real emulator persistence and authority boundaries",
  () => {
    it("rejects unauthenticated and non-operator weekly writes through the real HTTP handler", async () => {
      const body = JSON.stringify(outputCommand(`${prefix}-http-output`));
      expect(
        (await productionPost(request("/api/building/production", null, body)))
          .status,
      ).toBe(401);
      expect(
        (
          await productionPost(
            request("/api/building/production", collaborator, body),
          )
        ).status,
      ).toBe(403);
      expect(
        (await productionPost(request("/api/building/production", owner, body)))
          .status,
      ).toBe(200);
    });

    it("bounds malformed HTTP bodies without writing a record", async () => {
      expect(
        (
          await cyclesPost(
            request("/api/building/cycles", owner, "x".repeat(33_000)),
          )
        ).status,
      ).toBe(400);
      expect(
        (await asksPost(request("/api/building/asks", owner, "{"))).status,
      ).toBe(400);
    });

    it("serializes concurrent edits so only one revision wins", async () => {
      const draft = await executeProduction(
        owner,
        outputCommand(`${prefix}-revision`),
      );
      const update = productionCommandSchema.parse({
        ...outputCommand(draft.id),
        expectedRevision: draft.revision,
      });
      const results = await Promise.allSettled([
        executeProduction(owner, update),
        executeProduction(owner, update),
      ]);
      expect(
        results.filter((result) => result.status === "fulfilled"),
      ).toHaveLength(1);
      expect(
        results.filter((result) => result.status === "rejected"),
      ).toHaveLength(1);
      for (const result of results) {
        if (result.status === "rejected") {
          expect(result.reason).toBeInstanceOf(BuildConflict);
        }
      }
    });

    it("does not let another authenticated person mutate an owned output", async () => {
      const draft = await executeProduction(
        owner,
        outputCommand(`${prefix}-authority`),
      );
      await expect(
        executeProduction(outsider, {
          action: "withdraw",
          id: draft.id,
          expectedRevision: draft.revision,
        }),
      ).rejects.toBeInstanceOf(BuildForbidden);
    });

    it("requires source publication and suppresses outputs when that source is withdrawn", async () => {
      const draft = await executeProduction(
        owner,
        outputCommand(`${prefix}-publication`),
      );
      await expect(
        executeProduction(owner, {
          action: "publish",
          id: draft.id,
          expectedRevision: draft.revision,
          approveExactContent: true,
        }),
      ).rejects.toThrow("underlying Project");
      await projectRef().update({ privacy: "public" });
      const published = await executeProduction(owner, {
        action: "publish",
        id: draft.id,
        expectedRevision: draft.revision,
        approveExactContent: true,
      });
      expect(await getPublicOutput(published.id)).not.toBeNull();
      await projectRef().update({ privacy: "private" });
      expect(await getPublicOutput(published.id)).toBeNull();
      await executeProduction(owner, {
        action: "withdraw",
        id: published.id,
        expectedRevision: published.revision,
      });
    });

    it("enforces one active cycle under simultaneous start requests", async () => {
      const starts = ["one", "two"].map((suffix) =>
        cycleCommandSchema.parse({
          action: "start",
          id: `${prefix}-${suffix}`,
          expectedRevision: 0,
          project,
        }),
      );
      const results = await Promise.allSettled(
        starts.map((command) => executeBuildCycle(owner, command)),
      );
      expect(
        results.filter((result) => result.status === "fulfilled"),
      ).toHaveLength(1);
      expect(
        (await listBuildCycles(owner)).filter(
          (cycle) => cycle.status === "running",
        ),
      ).toHaveLength(1);
    });

    it("starts a cycle only on a Project the person owns", async () => {
      for (const actor of [outsider, collaborator]) {
        await expect(
          executeBuildCycle(
            actor,
            cycleCommandSchema.parse({
              action: "start",
              id: `${prefix}-denied-${actor}`,
              expectedRevision: 0,
              project,
            }),
          ),
        ).rejects.toBeInstanceOf(BuildForbidden);
      }
    });

    it("publishes one canonical ask without exposing source account IDs", async () => {
      const ask = await publishAsk();
      publishedAskId = ask.id;
      const response = await publicAsksGet(
        new Request(`https://buffaloprojects.com/api/public/asks?id=${ask.id}`),
      );
      expect(response.status).toBe(200);
      const text = await response.text();
      expect(text).toContain("prototype reviewer");
      expect(text).not.toContain(owner);
      expect(text).not.toContain("sourceFingerprint");
    });

    it("keeps a private response on the Project without granting any Project role, and supports withdrawal", async () => {
      const response = await executeResponse(
        outsider,
        responseCommandSchema.parse({
          action: "respond",
          askId: publishedAskId,
          senderName: "Fixture reviewer",
          message: "I can review the prototype",
          shareWithProjectOwner: true,
        }),
      );
      const doc = await projectRef().get();
      expect(doc.get("collaboratorIds")).not.toContain(outsider);
      expect(doc.get("coOwnerIds") ?? []).not.toContain(outsider);
      const inbox = await listProjectResponses(owner, project);
      expect(inbox.some((item) => item.id === response.id)).toBe(true);
      // A co-owner reads the same record, by the Project and across Projects.
      await projectRef().update({ coOwnerIds: [coOwner] });
      expect(
        (await listProjectResponses(coOwner, project)).map((item) => item.id),
      ).toContain(response.id);
      expect(
        (await listIncomingResponses(coOwner)).map((item) => item.id),
      ).toContain(response.id);
      await expect(
        listProjectResponses(collaborator, project),
      ).rejects.toBeInstanceOf(BuildForbidden);
      await projectRef().update({ coOwnerIds: [] });
      await expect(
        listProjectResponses(outsider, project),
      ).rejects.toBeInstanceOf(BuildForbidden);
      const withdrawn = await executeResponse(outsider, {
        action: "withdraw",
        id: response.id,
      });
      expect(withdrawn.message).toBe("");
      expect(
        (await listProjectResponses(owner, project)).some(
          (item) => item.id === response.id,
        ),
      ).toBe(false);
    });

    it("takes an edited ask off the page until its new words are approved, and refuses replies meanwhile", async () => {
      const edited = await executeAsk(
        owner,
        saveCommand(publishedAskId, 2, {
          text: "Changed request requiring review",
        }),
      );
      expect(edited.publication).toBe("draft");
      expect(await getPublicAsk(publishedAskId)).toBeNull();
      await expect(
        executeResponse(
          collaborator,
          responseCommandSchema.parse({
            action: "respond",
            askId: publishedAskId,
            senderName: "Fixture",
            message: "Helping",
            shareWithProjectOwner: true,
          }),
        ),
      ).rejects.toBeInstanceOf(BuildForbidden);
      const again = await approve(publishedAskId, edited.revision);
      expect((await getPublicAsk(publishedAskId))?.text).toBe(
        "Changed request requiring review",
      );
      expect(again.id).toBe(publishedAskId);
    });

    it("hides an ask whose stored words differ from the ones approved", async () => {
      const askDoc = adminDb
        .collection("projectAskPublications")
        .doc(publishedAskId);
      const before = (await askDoc.get()).get("text");
      await askDoc.update({ text: "Words nobody approved" });
      expect(await getPublicAsk(publishedAskId)).toBeNull();
      await askDoc.update({ text: before });
      expect(await getPublicAsk(publishedAskId)).not.toBeNull();
    });

    it("keeps three asks at most, drafts included, each approved on its own, and lists them for the Project", async () => {
      const second = await executeAsk(
        owner,
        saveCommand(`${prefix}-ask-2`, 0, {
          title: "Studio hours",
          kind: "offer",
        }),
      );
      const third = await executeAsk(
        owner,
        saveCommand(`${prefix}-ask-3`, 0, { title: "A tester" }),
      );
      await expect(
        executeAsk(
          owner,
          saveCommand(`${prefix}-ask-4`, 0, { title: "One too many" }),
        ),
      ).rejects.toThrow("asks at once");
      // Approving one leaves the others as drafts.
      await approve(second.id, second.revision);
      expect((await getPublicAsk(second.id))?.status).toBe("open");
      expect(await getPublicAsk(third.id)).toBeNull();
      expect(
        (await listProjectAsks(owner, project)).map((ask) => ask.id).sort(),
      ).toEqual([publishedAskId, second.id, third.id].sort());
      // A withdrawn ask frees its place.
      await executeAsk(owner, {
        action: "withdraw",
        id: third.id,
        expectedRevision: third.revision,
      });
      await executeAsk(
        owner,
        saveCommand(`${prefix}-ask-4`, 0, { title: "Now there is room" }),
      );
    });

    it("keeps an ended ask visible as ended, and out of the default list", async () => {
      const second = (await listProjectAsks(owner, project)).find(
        (ask) => ask.id === `${prefix}-ask-2`,
      );
      if (!second) {
        throw new Error("Expected the second ask");
      }
      const resolved = await executeAsk(owner, {
        action: "resolve",
        id: second.id,
        expectedRevision: second.revision,
        resolution: "Found someone",
      });
      expect(await getPublicAsk(second.id)).toMatchObject({
        status: "resolved",
        resolution: "Found someone",
        responseUrl: null,
      });
      const open = await listPublicAsks(null, "studio");
      expect(open.asks).toEqual([]);
      const all = await listPublicAsks(null, "studio", "all");
      expect(all.asks.map((ask) => ask.status)).toEqual(["resolved"]);
      await expect(
        executeAsk(owner, saveCommand(resolved.id, resolved.revision)),
      ).rejects.toThrow("resolved ask stays as it is");
      // Past its day, it says expired and still reads. Time passing is not an
      // edit, so the approved words and their day stay as they were.
      const approved = await getPublicAsk(publishedAskId);
      const stored = adminDb
        .collection("projectAskPublications")
        .doc(publishedAskId);
      const ended = addDays(today, -1);
      const current = (await stored.get()).data();
      await stored.update({
        expiresOn: ended,
        sourceFingerprint: askFingerprint({
          kind: words.kind,
          title: words.title,
          text: approved?.text ?? "",
          reach: words.reach,
          expiresOn: ended,
        }),
      });
      expect((await getPublicAsk(publishedAskId))?.status).toBe("expired");
      await stored.set({ ...current });
    });

    it("publishes selected approved WorkEntries and revokes the exhibit when evidence becomes private", async () => {
      const entryId = `${prefix}-evidence`;
      const entryRef = adminDb
        .collection("builders")
        .doc(owner)
        .collection("workEntries")
        .doc(entryId);
      await entryRef.set({
        id: entryId,
        title: "Fixture prototype delivered",
        projectId: project.projectId,
        visibility: "private",
        evidenceLinks: ["https://example.org/proof"],
      });
      const draft = await executeExhibit(
        owner,
        exhibitCommandSchema.parse({
          action: "save",
          id: `${prefix}-exhibit`,
          expectedRevision: 0,
          project,
          details: {
            format: "hardware",
            question: "Can this be made?",
            before: "A drawing",
            now: "A usable prototype",
            learned: "The mount needs work",
            nextNeed: "A reviewer",
            demoUrl: null,
            allowScienceFairDisplay: true,
          },
          workEntryIds: [entryId],
          askId: publishedAskId,
        }),
      );
      await expect(
        executeExhibit(owner, {
          action: "publish",
          id: draft.id,
          expectedRevision: draft.revision,
          approveExactContent: true,
        }),
      ).rejects.toThrow("private");
      await entryRef.update({ visibility: "public" });
      const published = await executeExhibit(owner, {
        action: "publish",
        id: draft.id,
        expectedRevision: draft.revision,
        approveExactContent: true,
      });
      expect(await getPublicExhibit(published.id)).not.toBeNull();
      await entryRef.update({ visibility: "private" });
      expect(await getPublicExhibit(published.id)).toBeNull();
    });

    it("exports only the authenticated account's section with explicit continuation", async () => {
      const exported = await readBuildExport(owner, "outputs", null);
      expect(exported.records.length).toBeGreaterThan(0);
      expect(
        exported.records.every(
          (record) => "ownerId" in record && record.ownerId === owner,
        ),
      ).toBe(true);
      expect(
        (await readBuildExport(outsider, "outputs", null)).records,
      ).toEqual([]);
    });

    it("blocks all new writes when account deletion begins", async () => {
      await adminDb
        .collection("builders")
        .doc(owner)
        .update({ status: "deleting" });
      await expect(
        executeProduction(owner, outputCommand(`${prefix}-after-deleting`)),
      ).rejects.toBeInstanceOf(BuildForbidden);
      expect(await getPublicAsk(publishedAskId)).toBeNull();
      await adminDb
        .collection("builders")
        .doc(owner)
        .update({ status: "active" });
    });
  },
);
