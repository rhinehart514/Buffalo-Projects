import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { POST as productionPost } from "../../app/api/building/production/route";
import { POST as cyclesPost } from "../../app/api/building/cycles/route";
import { POST as asksPost } from "../../app/api/building/asks/route";
import { GET as publicAsksGet } from "../../app/api/public/asks/route";

import { addDays, calendarDay, weekStart } from "@/building/calendar";
import { BuildConflict, BuildForbidden } from "@/lib/operationErrors";
import { readBuildExport, BUILDING_ACCOUNT_LINKS } from "@/building/privacy";
import { cycleCommandSchema } from "@/buildCycles/contracts";
import { executeBuildCycle, listBuildCycles } from "@/buildCycles/service";
import { exhibitCommandSchema } from "@/exhibits/contracts";
import { executeExhibit, getPublicExhibit } from "@/exhibits/service";
import {
  askCommandSchema,
  responseCommandSchema,
} from "@/projectAsks/contracts";
import { executeAsk, getPublicAsk } from "@/projectAsks/service";
import { executeAskResponse, listAskResponses } from "@/projectAsks/responses";
import { adminDb, adminAuth } from "@/services/firebaseAdmin";
import { productionCommandSchema } from "@/weeklyProduction/contracts";
import { executeProduction, getPublicOutput } from "@/weeklyProduction/service";

const prefix = `staged-${randomUUID()}`;
const owner = `${prefix}-owner`;
const collaborator = `${prefix}-member`;
const outsider = `${prefix}-outside`;
const users = [owner, collaborator, outsider];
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
const responseIdentitySchema = z.object({
  id: z.string(),
  revision: z.number(),
});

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
        privacy: "private",
        status: "active",
        tags: [],
        track: "builder",
        mode: "solo",
        createdAt: new Date(),
        lastActiveAt: new Date(),
      });
    const customToken = await adminAuth.createCustomToken(uid);
    const response = await fetch(
      "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=emulator",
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
    currentAsk: "Looking for a prototype reviewer",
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

async function publishAsk() {
  const draft = await executeAsk(
    owner,
    askCommandSchema.parse({
      action: "save",
      expectedRevision: 0,
      project,
      kind: "need",
      expiresOn: addDays(today, 30),
    }),
  );
  await projectRef().update({ privacy: "public" });
  return executeAsk(
    owner,
    askCommandSchema.parse({
      action: "publish",
      id: draft.id,
      expectedRevision: draft.revision,
      approveExactContent: true,
    }),
  );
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
          mode: "own-project",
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

    it("does not turn cycle participation into Project access, and allows departure after grant revocation", async () => {
      await expect(
        executeBuildCycle(
          outsider,
          cycleCommandSchema.parse({
            action: "start",
            id: `${prefix}-denied`,
            expectedRevision: 0,
            project,
            mode: "join-project",
          }),
        ),
      ).rejects.toBeInstanceOf(BuildForbidden);
      const cycle = await executeBuildCycle(
        collaborator,
        cycleCommandSchema.parse({
          action: "start",
          id: `${prefix}-member-cycle`,
          expectedRevision: 0,
          project,
          mode: "join-project",
        }),
      );
      await projectRef().update({ collaboratorIds: [] });
      await expect(
        executeBuildCycle(collaborator, {
          action: "pause",
          id: cycle.id,
          expectedRevision: cycle.revision,
        }),
      ).rejects.toBeInstanceOf(BuildForbidden);
      expect(
        (
          await executeBuildCycle(collaborator, {
            action: "withdraw",
            id: cycle.id,
            expectedRevision: cycle.revision,
          })
        ).status,
      ).toBe("withdrawn");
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

    it("accepts a private response without granting any Project role and supports withdrawal", async () => {
      const response = await executeAskResponse(
        outsider,
        responseCommandSchema.parse({
          action: "respond",
          askId: publishedAskId,
          expectedRevision: 0,
          senderName: "Fixture reviewer",
          message: "I can review the prototype",
          shareWithProjectOwner: true,
        }),
      );
      const identity = responseIdentitySchema.parse(response);
      const doc = await projectRef().get();
      expect(doc.get("collaboratorIds")).not.toContain(outsider);
      const inbox = await listAskResponses(owner);
      expect(inbox.received.some((item) => item.id === identity.id)).toBe(true);
      const withdrawn = await executeAskResponse(outsider, {
        action: "withdraw",
        id: identity.id,
        expectedRevision: identity.revision,
      });
      expect(withdrawn.message).toBe("");
      expect(
        (await listAskResponses(owner)).received.some(
          (item) => item.id === identity.id,
        ),
      ).toBe(false);
    });

    it("rejects a response when the source ask was edited after approval", async () => {
      await projectRef().update({
        currentAsk: "Changed request requiring review",
      });
      expect(await getPublicAsk(publishedAskId)).toBeNull();
      await expect(
        executeAskResponse(
          collaborator,
          responseCommandSchema.parse({
            action: "respond",
            askId: publishedAskId,
            expectedRevision: 0,
            senderName: "Fixture",
            message: "Helping",
            shareWithProjectOwner: true,
          }),
        ),
      ).rejects.toBeInstanceOf(BuildForbidden);
      await projectRef().update({
        currentAsk: "Looking for a prototype reviewer",
      });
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
