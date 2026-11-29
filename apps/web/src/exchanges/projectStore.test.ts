import { afterEach, describe, expect, it, vi } from "vitest";

import {
  executeResponse,
  listIncomingResponses,
  listProjectResponses,
  listSentResponses,
  sentResponseToAsk,
} from "./projectStore";

import {
  BuildConflict,
  BuildForbidden,
  BuildInvalid,
} from "@/lib/operationErrors";
import { askFingerprint } from "@/projectAsks/core";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date("2026-11-24T15:00:00.000Z");
const project = { ownerId: "maya", projectId: "mural" };

afterEach(() => vi.unstubAllEnvs());

function setup(privacy = "public") {
  vi.stubEnv("PUBLIC_PROFILES_OPEN", "true");
  const fixture = createFirestoreFixture();
  for (const uid of ["maya", "partner", "dan", "eve", "helper"]) {
    fixture.seed(`builders/${uid}`, { name: uid, privacy: "public" });
  }
  fixture.seed("builders/maya/projects/mural", {
    title: "Mural wall",
    privacy,
    coOwnerIds: ["partner"],
    collaboratorIds: ["helper"],
  });
  const content = {
    kind: "need",
    title: "A second pair of hands",
    text: "Priming the east wall.",
    reach: null,
    expiresOn: "2026-12-20",
  };
  fixture.seed("projectAskPublications/ask-1", {
    id: "ask-1",
    ownerId: "maya",
    revision: 2,
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
    project,
    ...content,
    publication: "published",
    lifecycle: "open",
    resolution: null,
    sourceFingerprint: askFingerprint(content),
    approvedAt: NOW.toISOString(),
  });
  return fixture;
}

const respond = {
  action: "respond" as const,
  askId: "ask-1",
  senderName: "Dan",
  message: "I can prime on Saturdays.",
  shareWithProjectOwner: true as const,
};

describe("responses kept on a Project", () => {
  it("is seen by the storage owner and every co-owner, and never by a collaborator", async () => {
    const { db } = setup();
    const view = await executeResponse("dan", respond, { db, now: NOW });
    expect(view).toMatchObject({ status: "sent", senderName: "Dan" });

    for (const uid of ["maya", "partner"]) {
      expect(await listProjectResponses(uid, project, { db })).toEqual([view]);
    }
    for (const uid of ["helper", "eve", "dan"]) {
      await expect(listProjectResponses(uid, project, { db })).rejects.toThrow(
        BuildForbidden,
      );
    }
    expect(
      (await listIncomingResponses("partner", { db })).map((r) => r.id),
    ).toEqual([view.id]);
    expect(
      (await listIncomingResponses("maya", { db })).map((r) => r.id),
    ).toEqual([view.id]);
    expect(await listIncomingResponses("eve", { db })).toEqual([]);
  });

  it("leaves a marker for each owner so the next notice run finds them", async () => {
    const fixture = setup();
    await executeResponse("dan", respond, { db: fixture.db, now: NOW });
    expect(
      [...fixture.values.keys()]
        .filter((path) => path.startsWith("exchangeAttention/"))
        .sort(),
    ).toEqual(["exchangeAttention/maya", "exchangeAttention/partner"]);
  });

  it("refuses an owner, a co-owner, a closed ask, a private project, and a second response", async () => {
    const { db } = setup();
    for (const uid of ["maya", "partner"]) {
      await expect(
        executeResponse(uid, respond, { db, now: NOW }),
      ).rejects.toThrow(BuildInvalid);
    }
    await executeResponse("dan", respond, { db, now: NOW });
    await expect(
      executeResponse("dan", respond, { db, now: NOW }),
    ).rejects.toThrow(BuildConflict);

    const closed = setup();
    const ask = closed.values.get("projectAskPublications/ask-1");
    closed.seed("projectAskPublications/ask-1", {
      ...ask,
      lifecycle: "resolved",
    });
    await expect(
      executeResponse("dan", respond, { db: closed.db, now: NOW }),
    ).rejects.toThrow(BuildForbidden);

    const priv = setup("private");
    await expect(
      executeResponse("dan", respond, { db: priv.db, now: NOW }),
    ).rejects.toThrow(BuildForbidden);
  });

  it("takes no response while public pages are closed", async () => {
    const { db } = setup();
    vi.stubEnv("PUBLIC_PROFILES_OPEN", "false");
    await expect(
      executeResponse("dan", respond, { db, now: NOW }),
    ).rejects.toThrow(BuildForbidden);
  });

  it("is replied to by a co-owner, and the responder reads the reply once", async () => {
    const { db } = setup();
    const sent = await executeResponse("dan", respond, { db, now: NOW });
    const later = new Date(NOW.getTime() + 3_600_000);
    await expect(
      executeResponse(
        "helper",
        { action: "reply", id: sent.id, message: "hi" },
        { db, now: later },
      ),
    ).rejects.toThrow(BuildForbidden);
    await expect(
      executeResponse(
        "dan",
        { action: "reply", id: sent.id, message: "me" },
        { db, now: later },
      ),
    ).rejects.toThrow(BuildForbidden);

    const replied = await executeResponse(
      "partner",
      { action: "reply", id: sent.id, message: "Come Saturday." },
      { db, now: later },
    );
    expect(replied).toMatchObject({
      status: "replied",
      reply: "Come Saturday.",
    });
    expect((await sentResponseToAsk("dan", "ask-1", { db }))?.news).toBe(true);

    await executeResponse(
      "dan",
      { action: "seen", id: sent.id },
      { db, now: later },
    );
    expect((await sentResponseToAsk("dan", "ask-1", { db }))?.news).toBe(false);
    await expect(
      executeResponse(
        "maya",
        { action: "close", id: sent.id },
        { db, now: later },
      ),
    ).rejects.toThrow(BuildConflict);
  });

  it("lets the responder take it back, which hides it from the owners and allows a fresh one", async () => {
    const { db } = setup();
    const sent = await executeResponse("dan", respond, { db, now: NOW });
    await executeResponse(
      "dan",
      { action: "withdraw", id: sent.id },
      { db, now: NOW },
    );
    expect(await listProjectResponses("maya", project, { db })).toEqual([]);
    expect((await listSentResponses("dan", { db }))[0]).toMatchObject({
      responderName: "",
    });

    const again = await executeResponse(
      "dan",
      { ...respond, message: "Second thought." },
      { db, now: NOW },
    );
    expect(again).toMatchObject({ status: "sent", message: "Second thought." });
  });

  it("stops a reply to an account that has been disabled", async () => {
    const fixture = setup();
    const sent = await executeResponse("dan", respond, {
      db: fixture.db,
      now: NOW,
    });
    fixture.seed("builders/dan", { name: "dan", status: "deleting" });
    await expect(
      executeResponse(
        "maya",
        { action: "close", id: sent.id },
        { db: fixture.db, now: NOW },
      ),
    ).rejects.toThrow(BuildForbidden);
  });
});
