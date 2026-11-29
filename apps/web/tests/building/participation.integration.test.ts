import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { PATCH as gridPatch } from "../../app/api/project-import/route";
import { POST as snapshotPost } from "../../app/api/project-import/snapshot/route";

import { executeBuilderEngagement } from "@/projectEngagements/service";
import {
  listOwnCredits,
  listPartyCredits,
  listProjectCredits,
  listProjectEngagements,
} from "@/projectEngagements/service";
import type { ImportedProject } from "@/projectImport/github";
import type { ProjectChoice } from "@/projectImport/model";
import {
  executeAsk,
  getPublicAsk,
  listProjectAsks,
} from "@/projectAsks/service";
import { reservedWorkProjectId } from "@/projectImport/workProject";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { addDays, calendarDay } from "@/time/buffaloDate";
import { BuildForbidden } from "@/lib/operationErrors";

const prefix = `part-${randomUUID()}`;
const owner = `${prefix}-owner`;
const helper = `${prefix}-helper`;
const collaborator = `${prefix}-collab`;
const users = [owner, helper, collaborator];
const tokens = new Map<string, string>();
const tokenSchema = z.object({ idToken: z.string() });
const authHost = process.env["FIREBASE_AUTH_EMULATOR_HOST"] ?? "127.0.0.1:9099";
const repoName = "gridowner/app";
const workProjectId = reservedWorkProjectId(owner, repoName);

const repo: ImportedProject = {
  fullName: repoName,
  name: "app",
  owner: "gridowner",
  ownerIsOrg: false,
  private: false,
  description: "A small app",
  topics: [],
  languages: [],
  liveUrl: "https://app.test",
  liveUrlSource: null,
  liveStatus: 200,
  lastDeploy: null,
  deployHistory: [],
  iconUrl: null,
  lastCommit: null,
  pushedAt: "",
  commits30d: 1,
  commitsCapped: false,
  agentCommits30d: 0,
  activeDays30d: 1,
  people: ["gridowner"],
  agents: [],
  stage: "building",
  findings: [],
};

beforeAll(async () => {
  process.env["PUBLIC_PROFILES_OPEN"] = "true";
  process.env["PROJECT_IMPORT_ALLOWLIST_ONLY"] = "0";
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
        name: uid,
        handle: uid,
        email: `${uid}@fixture.invalid`,
        privacy: "public",
        status: "active",
        tags: [],
        track: "builder",
        mode: "solo",
        createdAt: new Date(),
        lastActiveAt: new Date(),
      });
    const response = await fetch(
      `http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=emulator`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: await adminAuth.createCustomToken(uid),
          returnSecureToken: true,
        }),
      },
    );
    if (!response.ok) {
      throw new Error("Isolated emulator sign-in failed");
    }
    tokens.set(uid, tokenSchema.parse(await response.json()).idToken);
  }
});

afterAll(async () => {
  for (const uid of users) {
    await adminDb.recursiveDelete(adminDb.collection("builders").doc(uid));
    await adminAuth.deleteUser(uid);
  }
  for (const collection of ["projectAskPublications", "projectEngagements"]) {
    for (const field of ["ownerId", "partyId"]) {
      const found = await adminDb
        .collection(collection)
        .where(field, "==", owner)
        .get();
      for (const document of found.docs) {
        await document.ref.delete();
      }
    }
  }
});

interface Snapshot {
  login: string;
  projects: ImportedProject[];
}
interface Patch {
  repo: string;
  choice: ProjectChoice;
}

function call(
  method: string,
  uid: string,
  path: string,
  body: Snapshot | Patch,
) {
  return new Request(`https://buffaloprojects.com/api/project-import${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${tokens.get(uid) ?? "missing"}`,
    },
    body: JSON.stringify(body),
  });
}

const projectRef = () =>
  adminDb
    .collection("builders")
    .doc(owner)
    .collection("projects")
    .doc(workProjectId);

describe.sequential("a repository on the Grid, on a real emulator", () => {
  it("has its Work Project when the import lands, and the Grid level moves its asks in and out of public", async () => {
    const landed = await snapshotPost(
      call("POST", owner, "/snapshot", {
        login: "gridowner",
        projects: [repo],
      }),
    );
    expect(landed.status).toBe(200);
    expect((await projectRef().get()).data()).toMatchObject({
      privacy: "private",
      title: "app",
    });

    const draft = await executeAsk(owner, {
      action: "save",
      id: `${prefix}-ask`,
      expectedRevision: 0,
      projectId: workProjectId,
      kind: "need",
      title: "Hands",
      text: "Two Saturdays.",
      reach: null,
      expiresOn: addDays(calendarDay(new Date()), 30),
    });
    await expect(
      executeAsk(owner, {
        action: "publish",
        id: draft.id,
        expectedRevision: draft.revision,
        approveExactContent: true,
      }),
    ).rejects.toThrow("must be public");

    const opened = await gridPatch(
      call("PATCH", owner, "", {
        repo: repoName,
        choice: { show: true, sharing: "public", public: true },
      }),
    );
    expect(await opened.json()).toMatchObject({
      workProjectId,
      privacy: "public",
    });
    await executeAsk(owner, {
      action: "publish",
      id: draft.id,
      expectedRevision: draft.revision,
      approveExactContent: true,
    });
    expect(await getPublicAsk(draft.id)).toMatchObject({ status: "open" });

    const closed = await gridPatch(
      call("PATCH", owner, "", {
        repo: repoName,
        choice: { show: true, sharing: "private", public: false },
      }),
    );
    expect(await closed.json()).toMatchObject({ privacy: "private" });
    expect(await getPublicAsk(draft.id)).toBeNull();
    const [kept] = await listProjectAsks(owner, {
      ownerId: owner,
      projectId: workProjectId,
    });
    expect(kept).toMatchObject({ publication: "withdrawn", resolution: null });
  });
});

describe.sequential("taking part, on a real emulator", () => {
  const reference = { ownerId: owner, projectId: workProjectId };

  it("keeps an ended contribution credited on both pages, and keeps a collaborator out of the messages", async () => {
    await projectRef().update({
      privacy: "public",
      slug: "app",
      collaboratorIds: [collaborator],
    });
    const proposed = await executeBuilderEngagement(owner, {
      action: "propose",
      expectedRevision: 0,
      party: { kind: "builder", handle: helper },
      project: reference,
      role: "contributor",
      briefId: null,
      message: "Helped with the first release.",
      showCredit: true,
    });
    const active = await executeBuilderEngagement(helper, {
      action: "confirm",
      id: proposed.id,
      expectedRevision: proposed.revision,
      note: "",
      showCredit: true,
    });
    expect(await listProjectCredits(reference)).toHaveLength(1);
    await executeBuilderEngagement(owner, {
      action: "end",
      id: active.id,
      expectedRevision: active.revision,
      note: "Finished",
    });
    expect(await listProjectCredits(reference)).toEqual([
      expect.objectContaining({ projectTitle: "app", role: "contributor" }),
    ]);
    expect(await listPartyCredits(helper)).toHaveLength(1);
    expect((await listOwnCredits(owner)).onProjects).toHaveLength(1);

    expect(await listProjectEngagements(owner, reference)).toHaveLength(1);
    await expect(
      listProjectEngagements(collaborator, reference),
    ).rejects.toBeInstanceOf(BuildForbidden);

    // The Project leaves its owner's page: the credit shows nowhere.
    await projectRef().update({ ownerPageHidden: [owner] });
    expect(await listProjectCredits(reference)).toEqual([]);
    expect(await listPartyCredits(helper)).toEqual([]);
  });
});
