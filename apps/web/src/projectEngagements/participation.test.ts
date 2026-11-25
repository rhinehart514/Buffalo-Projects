import { afterEach, describe, expect, it, vi } from "vitest";

import { askFingerprint } from "@/projectAsks/core";
import type { NetworkSubject } from "@/lib/http/networkAuth";
import { BuildForbidden, BuildInvalid } from "@/lib/operationErrors";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "@/organizations/testFixtures";
import { createFirestoreFixture } from "@/test/firestoreFixture";

import {
  executeBuilderEngagement,
  executeOrganizationEngagement,
  listOrganizationCredits,
  listOwnedEngagements,
  listPartyCredits,
  listProjectCredits,
  listProjectEngagements,
} from "./service";

const NOW = new Date("2026-11-24T15:00:00.000Z");
const ORG = "organization:hub";
const project = { ownerId: "maya", projectId: "mural" };
const steward = (uid: string): NetworkSubject => ({
  uid,
  email: `${uid}@example.org`,
  emailVerified: true,
  isAdmin: false,
});

afterEach(() => vi.unstubAllEnvs());

function setup(stewards: readonly string[] = ["hubkeeper"]) {
  const fixture = createFirestoreFixture();
  fixture.seed(
    `organizationsV2/${ORG}`,
    organizationRecordFixture({
      id: ORG,
      slug: "the-hub",
      displayName: "The Hub",
      revision: 1,
    }),
  );
  for (const uid of stewards) {
    fixture.seed(
      `organizationsV2/${ORG}/grants/${uid}`,
      organizationGrantFixture({
        id: uid,
        organizationId: ORG,
        subjectId: uid,
        role: "steward",
      }),
    );
  }
  for (const [uid, handle] of [
    ["maya", "maya"],
    ["dan", "dan"],
    ["partner", "partner"],
    ["hubkeeper", "hubkeeper"],
  ] as const) {
    fixture.seed(`builders/${uid}`, { handle, name: uid, privacy: "public" });
  }
  fixture.seed("builders/maya/projects/mural", {
    title: "Mural wall",
    privacy: "public",
    slug: "mural-wall",
    coOwnerIds: ["partner"],
    collaboratorIds: ["dan"],
  });
  return fixture;
}

const nameOrg = {
  action: "propose" as const,
  expectedRevision: 0,
  party: { kind: "organization" as const, organizationId: ORG },
  project,
  role: "host" as const,
  briefId: null,
  message: "The Hub hosts the wall.",
  showCredit: true,
};

const confirm = (id: string, expectedRevision: number) => ({
  action: "confirm" as const,
  id,
  expectedRevision,
  note: "",
  showCredit: true,
});

/** A host engagement both sides kept, active. */
async function activeHost(db: ReturnType<typeof setup>["db"]) {
  const proposed = await executeBuilderEngagement("maya", nameOrg, db, NOW);
  return executeOrganizationEngagement(
    ORG,
    steward("hubkeeper"),
    confirm(proposed.id, 1),
    db,
    NOW,
  );
}

describe("credit follows what happened, not only what is current", () => {
  it("keeps an ended relationship credited on both pages, and never one that was declined or withdrawn", async () => {
    const { db } = setup();
    const active = await activeHost(db);
    const ended = await executeBuilderEngagement(
      "maya",
      { action: "end", id: active.id, expectedRevision: 2, note: "Done" },
      db,
      NOW,
    );
    expect(ended.state).toBe("ended");
    expect(await listOrganizationCredits(ORG, db)).toHaveLength(1);
    expect(await listProjectCredits(project, db)).toHaveLength(1);

    const declined = setup();
    const proposed = await executeBuilderEngagement(
      "maya",
      nameOrg,
      declined.db,
      NOW,
    );
    await executeOrganizationEngagement(
      ORG,
      steward("hubkeeper"),
      {
        action: "decline",
        id: proposed.id,
        expectedRevision: 1,
        note: "",
      },
      declined.db,
      NOW,
    );
    expect(await listOrganizationCredits(ORG, declined.db)).toEqual([]);

    const withdrawn = setup();
    const offered = await executeBuilderEngagement(
      "maya",
      nameOrg,
      withdrawn.db,
      NOW,
    );
    await executeBuilderEngagement(
      "maya",
      { action: "withdraw", id: offered.id, expectedRevision: 1, note: "" },
      withdrawn.db,
      NOW,
    );
    expect(await listProjectCredits(project, withdrawn.db)).toEqual([]);
  });

  it("lets the Project side end delivered work the requester never answers", async () => {
    const { db } = setup();
    // A requester needs its brief when the Project side proposes it.
    await expect(
      executeBuilderEngagement(
        "maya",
        { ...nameOrg, role: "requester" },
        db,
        NOW,
      ),
    ).rejects.toBeInstanceOf(BuildInvalid);
    // So it starts from the Organization.
    const started = await executeOrganizationEngagement(
      ORG,
      steward("hubkeeper"),
      {
        action: "propose",
        expectedRevision: 0,
        projectUrl: "/b/maya/mural-wall",
        role: "requester",
        message: "We asked for it.",
        showCredit: true,
      },
      db,
      NOW,
    );
    const active = await executeBuilderEngagement(
      "maya",
      confirm(started.id, 1),
      db,
      NOW,
    );
    const delivered = await executeBuilderEngagement(
      "maya",
      {
        action: "deliver",
        id: active.id,
        expectedRevision: 2,
        text: "Ready",
        url: null,
      },
      db,
      NOW,
    );
    expect(delivered.state).toBe("delivered");
    const ended = await executeBuilderEngagement(
      "maya",
      { action: "end", id: delivered.id, expectedRevision: 3, note: "" },
      db,
      NOW,
    );
    expect(ended.state).toBe("ended");
    expect(await listOrganizationCredits(ORG, db)).toEqual([]);
  });
});

describe("what a credit says about its Project is read now", () => {
  it("shows a rename on the credit and the owner's list, and none after the Project leaves its owner's page", async () => {
    const fixture = setup();
    const { db } = fixture;
    const active = await activeHost(db);
    fixture.seed("builders/maya/projects/mural", {
      ...fixture.values.get("builders/maya/projects/mural"),
      title: "Mural wall, east side",
    });
    expect(active).not.toHaveProperty("projectTitle");
    expect(await listOrganizationCredits(ORG, db)).toEqual([
      expect.objectContaining({ projectTitle: "Mural wall, east side" }),
    ]);
    expect(await listOwnedEngagements("maya", db)).toEqual([
      expect.objectContaining({ projectTitle: "Mural wall, east side" }),
    ]);

    fixture.seed("builders/maya/projects/mural", {
      ...fixture.values.get("builders/maya/projects/mural"),
      ownerPageHidden: ["maya"],
    });
    expect(await listOrganizationCredits(ORG, db)).toEqual([]);
    expect(await listPartyCredits("hubkeeper", db)).toEqual([]);
    expect(await listProjectCredits(project, db)).toEqual([]);
  });
});

describe("who may read and sign", () => {
  it("keeps a collaborator out of what the two sides said", async () => {
    const { db } = setup();
    await activeHost(db);
    await expect(
      listProjectEngagements("dan", project, db),
    ).rejects.toBeInstanceOf(BuildForbidden);
    expect(await listProjectEngagements("partner", project, db)).toHaveLength(
      1,
    );
  });

  it("refuses a person who holds a grant on both sides", async () => {
    const both = setup(["hubkeeper", "maya"]);
    await expect(
      executeBuilderEngagement("maya", nameOrg, both.db, NOW),
    ).rejects.toThrow("both sides");
    await expect(
      executeOrganizationEngagement(
        ORG,
        steward("maya"),
        {
          action: "propose",
          expectedRevision: 0,
          projectUrl: "/b/maya/mural-wall",
          role: "host",
          message: "We host it.",
          showCredit: true,
        },
        both.db,
        NOW,
      ),
    ).rejects.toThrow("both sides");

    // Someone else proposed; the owner who is also a steward cannot confirm either.
    const proposed = await executeBuilderEngagement(
      "partner",
      nameOrg,
      both.db,
      NOW,
    );
    await expect(
      executeOrganizationEngagement(
        ORG,
        steward("maya"),
        confirm(proposed.id, 1),
        both.db,
        NOW,
      ),
    ).rejects.toThrow("both sides");
  });
});

describe("a long history keeps its newest records", () => {
  it("drops the oldest, not arbitrary ones, past the list limit", async () => {
    const fixture = setup();
    const { db } = fixture;
    const template = await activeHost(db);
    for (let index = 0; index < 205; index += 1) {
      const id = `old-${index}`;
      fixture.seed(`projectEngagements/${id}`, {
        ...template,
        id,
        role: "user",
        updatedAt: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
      });
    }
    // Re-seed so the newest record is stored last: an unordered limit loses it.
    fixture.values.delete(`projectEngagements/${template.id}`);
    fixture.seed(`projectEngagements/${template.id}`, template);
    const listed = await listOwnedEngagements("maya", db);
    expect(listed).toHaveLength(200);
    expect(listed[0]?.id).toBe(template.id);
    expect(listed.some((view) => view.id === "old-0")).toBe(false);
  });
});

describe("answering an ask needs the Project's page to be readable", () => {
  const fromAsk = {
    action: "propose_from_ask" as const,
    expectedRevision: 0,
    askId: "need",
    role: "contributor" as const,
    briefId: null,
    message: "I can prime on Saturday.",
    showCredit: true,
  };
  function withAsk() {
    const fixture = setup();
    const content = {
      kind: "need" as const,
      title: "Hands",
      text: "Priming the east wall.",
      reach: null,
      expiresOn: "2026-12-20",
    };
    fixture.seed("projectAskPublications/need", {
      id: "need",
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

  it("is refused while public pages are closed", async () => {
    const { db } = withAsk();
    vi.stubEnv("PUBLIC_PROFILES_OPEN", "false");
    await expect(
      executeBuilderEngagement("dan", fromAsk, db, NOW),
    ).rejects.toBeInstanceOf(BuildInvalid);
  });

  it("is refused once the owner has taken the Project off their page, or made their profile private", async () => {
    const hidden = withAsk();
    hidden.seed("builders/maya/projects/mural", {
      ...hidden.values.get("builders/maya/projects/mural"),
      ownerPageHidden: ["maya"],
    });
    await expect(
      executeBuilderEngagement("dan", fromAsk, hidden.db, NOW),
    ).rejects.toBeInstanceOf(BuildInvalid);

    const closed = withAsk();
    closed.seed("builders/maya", {
      handle: "maya",
      name: "maya",
      privacy: "private",
    });
    await expect(
      executeBuilderEngagement("dan", fromAsk, closed.db, NOW),
    ).rejects.toBeInstanceOf(BuildInvalid);

    const open = withAsk();
    await expect(
      executeBuilderEngagement("dan", fromAsk, open.db, NOW),
    ).resolves.toMatchObject({ state: "proposed", partyId: "dan" });
  });
});
