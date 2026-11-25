import { afterEach, describe, expect, it, vi } from "vitest";

import {
  engagementId,
  executeBuilderEngagement,
  executeOrganizationEngagement,
  listOrganizationCredits,
  listOwnedEngagements,
  listPartyCredits,
  listPartyEngagements,
  listPublicBuilderCredits,
  listPublicProjectCredits,
  listProfileCredits,
  listProjectCredits,
} from "./service";

import { BuildForbidden, BuildInvalid } from "@/lib/operationErrors";
import { askFingerprint } from "@/projectAsks/core";
import { createFirestoreFixture } from "@/test/firestoreFixture";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "@/organizations/testFixtures";

const NOW = new Date("2026-11-24T15:00:00.000Z");
const project = { ownerId: "maya", projectId: "mural" };

function ask(
  id: string,
  ownerId: string,
  reference: { ownerId: string; projectId: string },
  overrides: {
    kind?: "need" | "offer";
    expiresOn?: string;
    publication?: "draft" | "published";
  } = {},
) {
  const content = {
    kind: overrides.kind ?? "need",
    title: "A second pair of hands",
    text: "Priming the east wall before the weather turns.",
    reach: null,
    expiresOn: overrides.expiresOn ?? "2026-12-20",
  };
  return {
    id,
    ownerId,
    revision: 2,
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
    project: reference,
    ...content,
    publication: overrides.publication ?? "published",
    lifecycle: "open",
    resolution: null,
    sourceFingerprint: askFingerprint(content),
    approvedAt: NOW.toISOString(),
  };
}

function setup() {
  const fixture = createFirestoreFixture();
  fixture.seed("builders/maya", {
    handle: "maya",
    name: "Maya",
    privacy: "public",
  });
  fixture.seed("builders/dan", {
    handle: "dan",
    name: "Dan Reyes",
    privacy: "public",
  });
  fixture.seed("builders/eve", { name: "Eve", privacy: "public" });
  fixture.seed("builders/partner", {
    handle: "partner",
    name: "Partner",
    privacy: "public",
  });
  fixture.seed("builders/maya/projects/mural", {
    title: "Mural wall",
    privacy: "public",
    slug: "mural-wall",
    coOwnerIds: ["partner"],
  });
  fixture.seed("builders/dan/projects/stall", {
    title: "Market stall",
    privacy: "public",
    slug: "market-stall",
  });
  fixture.seed(
    "projectAskPublications/need-hands",
    ask("need-hands", "maya", project),
  );
  fixture.seed(
    "projectAskPublications/dan-need",
    ask("dan-need", "dan", { ownerId: "dan", projectId: "stall" }),
  );
  return fixture;
}

const namedHelper = {
  action: "propose" as const,
  expectedRevision: 0,
  party: { kind: "builder" as const, handle: "dan" },
  project,
  role: "contributor" as const,
  briefId: null,
  message: "Dan primed the east wall.",
  showCredit: true,
};

const confirm = (id: string, expectedRevision: number) => ({
  action: "confirm" as const,
  id,
  expectedRevision,
  note: "",
  showCredit: true,
});

describe("a person as the other party", () => {
  it("is named by the owner, confirms, and shows on both pages once both keep it", async () => {
    const { db } = setup();
    const proposed = await executeBuilderEngagement(
      "maya",
      namedHelper,
      db,
      NOW,
    );
    expect(proposed).toMatchObject({
      state: "proposed",
      partyKind: "builder",
      partyId: "dan",
      role: "contributor",
      credit: { project: true, party: false },
    });
    expect(proposed.id).toBe(
      engagementId({
        partyKind: "builder",
        partyId: "dan",
        ...project,
        role: "contributor",
        briefId: null,
      }),
    );
    // Only the named person sees it, and nothing is public yet.
    expect(await listProjectCredits(project, db)).toEqual([]);
    expect(await listPartyCredits("dan", db)).toEqual([]);
    expect(await listPartyEngagements("dan", db)).toEqual([
      expect.objectContaining({
        viewer: "party",
        counterpart: { name: "Maya", path: "/b/maya" },
      }),
    ]);
    expect(await listPartyEngagements("eve", db)).toEqual([]);

    const active = await executeBuilderEngagement(
      "dan",
      confirm(proposed.id, 1),
      db,
      NOW,
    );
    expect(active.state).toBe("active");

    expect(await listProjectCredits(project, db)).toEqual([
      expect.objectContaining({
        label: "Made with",
        partyLabel: "Helped make",
        party: {
          kind: "builder",
          id: "dan",
          name: "Dan Reyes",
          path: "/b/dan",
        },
      }),
    ]);
    expect(await listPartyCredits("dan", db)).toEqual([
      expect.objectContaining({
        partyLabel: "Helped make",
        projectTitle: "Mural wall",
        projectPath: "/b/maya/mural-wall",
        builderName: "Maya",
      }),
    ]);
    expect(
      await listProfileCredits(
        [{ ...project, projectPath: "/b/maya/mural-wall" }],
        db,
      ),
    ).toEqual([
      expect.objectContaining({
        party: expect.objectContaining({ id: "dan" }),
      }),
    ]);
    expect(await listOwnedEngagements("maya", db)).toEqual([
      expect.objectContaining({
        viewer: "project",
        counterpart: { name: "Dan Reyes", path: "/b/dan" },
      }),
    ]);
  });

  it("lets either side take the credit back, and both must keep it for it to show", async () => {
    const { db } = setup();
    const proposed = await executeBuilderEngagement(
      "maya",
      namedHelper,
      db,
      NOW,
    );
    let record = await executeBuilderEngagement(
      "dan",
      confirm(proposed.id, 1),
      db,
      NOW,
    );

    record = await executeBuilderEngagement(
      "dan",
      {
        action: "credit",
        id: record.id,
        expectedRevision: record.revision,
        show: false,
      },
      db,
      NOW,
    );
    expect(await listProjectCredits(project, db)).toEqual([]);
    expect(await listPartyCredits("dan", db)).toEqual([]);

    // Dan showing it again is not enough if Maya took hers back.
    record = await executeBuilderEngagement(
      "partner",
      {
        action: "credit",
        id: record.id,
        expectedRevision: record.revision,
        show: false,
      },
      db,
      NOW,
    );
    record = await executeBuilderEngagement(
      "dan",
      {
        action: "credit",
        id: record.id,
        expectedRevision: record.revision,
        show: true,
      },
      db,
      NOW,
    );
    expect(await listProjectCredits(project, db)).toEqual([]);
    await executeBuilderEngagement(
      "maya",
      {
        action: "credit",
        id: record.id,
        expectedRevision: record.revision,
        show: true,
      },
      db,
      NOW,
    );
    expect(await listProjectCredits(project, db)).toHaveLength(1);
  });

  it("hides a credit when the person's profile or the Project stops being public", async () => {
    const fixture = setup();
    const proposed = await executeBuilderEngagement(
      "maya",
      namedHelper,
      fixture.db,
      NOW,
    );
    await executeBuilderEngagement(
      "dan",
      confirm(proposed.id, 1),
      fixture.db,
      NOW,
    );
    fixture.seed("builders/dan", {
      handle: "dan",
      name: "Dan Reyes",
      privacy: "private",
    });
    expect(await listProjectCredits(project, fixture.db)).toEqual([]);
    expect(await listPartyCredits("dan", fixture.db)).toEqual([]);
    fixture.seed("builders/dan", {
      handle: "dan",
      name: "Dan Reyes",
      privacy: "public",
    });
    expect(await listPartyCredits("dan", fixture.db)).toHaveLength(1);
    fixture.seed("builders/maya/projects/mural", {
      ...fixture.values.get("builders/maya/projects/mural"),
      privacy: "private",
    });
    expect(await listPartyCredits("dan", fixture.db)).toEqual([]);
  });

  it("speaks for nobody else, and nobody speaks for the person", async () => {
    const { db } = setup();
    const proposed = await executeBuilderEngagement(
      "maya",
      namedHelper,
      db,
      NOW,
    );
    // The owner cannot confirm their own proposal, and a co-owner cannot sign for Dan.
    await expect(
      executeBuilderEngagement("maya", confirm(proposed.id, 1), db, NOW),
    ).rejects.toThrow("can't be changed");
    await expect(
      executeBuilderEngagement("partner", confirm(proposed.id, 1), db, NOW),
    ).rejects.toThrow("can't be changed");
    await expect(
      executeBuilderEngagement("eve", confirm(proposed.id, 1), db, NOW),
    ).rejects.toBeInstanceOf(BuildForbidden);
    // Dan may withdraw nothing he did not propose.
    await expect(
      executeBuilderEngagement(
        "dan",
        { action: "withdraw", id: proposed.id, expectedRevision: 1, note: "" },
        db,
        NOW,
      ),
    ).rejects.toThrow("can't be changed");
  });

  it("refuses a party who already owns the Project, and a name nobody has", async () => {
    const { db } = setup();
    await expect(
      executeBuilderEngagement(
        "maya",
        { ...namedHelper, party: { kind: "builder", handle: "partner" } },
        db,
        NOW,
      ),
    ).rejects.toThrow("already own this project");
    await expect(
      executeBuilderEngagement(
        "maya",
        { ...namedHelper, party: { kind: "builder", handle: "maya" } },
        db,
        NOW,
      ),
    ).rejects.toThrow("someone else");
    await expect(
      executeBuilderEngagement(
        "maya",
        { ...namedHelper, party: { kind: "builder", handle: "nobody" } },
        db,
        NOW,
      ),
    ).rejects.toBeInstanceOf(BuildInvalid);
    await expect(
      executeBuilderEngagement("dan", { ...namedHelper }, db, NOW),
    ).rejects.toBeInstanceOf(BuildForbidden);
  });

  it("stops a confirmed person who later becomes a co-owner from signing as the party", async () => {
    const fixture = setup();
    const proposed = await executeBuilderEngagement(
      "maya",
      namedHelper,
      fixture.db,
      NOW,
    );
    fixture.seed("builders/maya/projects/mural", {
      ...fixture.values.get("builders/maya/projects/mural"),
      coOwnerIds: ["partner", "dan"],
    });
    await expect(
      executeBuilderEngagement("dan", confirm(proposed.id, 1), fixture.db, NOW),
    ).rejects.toBeInstanceOf(BuildForbidden);
  });
});

describe("a person answers a Project's open ask", () => {
  const fromAsk = {
    action: "propose_from_ask" as const,
    expectedRevision: 0,
    askId: "need-hands",
    role: "contributor" as const,
    briefId: null,
    message: "I can prime on Saturday.",
    showCredit: true,
  };

  it("proposes from the ask, and the owner confirms", async () => {
    const { db } = setup();
    const proposed = await executeBuilderEngagement("dan", fromAsk, db, NOW);
    expect(proposed).toMatchObject({
      state: "proposed",
      partyKind: "builder",
      partyId: "dan",
      ownerId: "maya",
      projectId: "mural",
      projectTitle: "Mural wall",
      proposal: { side: "party", actorId: "dan" },
      credit: { project: false, party: true },
    });
    // The co-owner can answer for the Project.
    const active = await executeBuilderEngagement(
      "partner",
      confirm(proposed.id, 1),
      db,
      NOW,
    );
    expect(active.state).toBe("active");
    expect(await listProjectCredits(project, db)).toHaveLength(1);
  });

  it("needs an ask that is open, approved, on a public Project, and not their own", async () => {
    const fixture = setup();
    const { db } = fixture;
    await expect(
      executeBuilderEngagement(
        "dan",
        { ...fromAsk, askId: "missing" },
        db,
        NOW,
      ),
    ).rejects.toThrow("no longer open");
    await expect(
      executeBuilderEngagement(
        "dan",
        fromAsk,
        db,
        new Date("2026-12-22T12:00:00.000Z"),
      ),
    ).rejects.toThrow("no longer open");
    fixture.seed(
      "projectAskPublications/need-hands",
      ask("need-hands", "maya", project, { publication: "draft" }),
    );
    await expect(
      executeBuilderEngagement("dan", fromAsk, db, NOW),
    ).rejects.toThrow("no longer open");
    fixture.seed(
      "projectAskPublications/need-hands",
      ask("need-hands", "maya", project),
    );
    fixture.seed("builders/maya/projects/mural", {
      ...fixture.values.get("builders/maya/projects/mural"),
      privacy: "private",
    });
    await expect(
      executeBuilderEngagement("dan", fromAsk, db, NOW),
    ).rejects.toThrow("no longer open");
    fixture.seed("builders/maya/projects/mural", {
      ...fixture.values.get("builders/maya/projects/mural"),
      privacy: "public",
    });
    await expect(
      executeBuilderEngagement("maya", fromAsk, db, NOW),
    ).rejects.toThrow("your own project");
    await expect(
      executeBuilderEngagement("partner", fromAsk, db, NOW),
    ).rejects.toThrow("your own project");
  });

  it("needs a builder profile, so there is a page to credit", async () => {
    const { db } = setup();
    await expect(
      executeBuilderEngagement("eve", fromAsk, db, NOW),
    ).rejects.toThrow("profile");
  });
});

describe("a person as requester", () => {
  const deliverTo = {
    action: "propose" as const,
    expectedRevision: 0,
    party: { kind: "builder" as const, handle: "dan" },
    project,
    role: "requester" as const,
    briefId: "dan-need",
    message: "I can take this on.",
    showCredit: true,
  };

  it("answers the person's own published need ask, delivers, and is accepted", async () => {
    const { db } = setup();
    await expect(
      executeBuilderEngagement(
        "maya",
        { ...deliverTo, briefId: null },
        db,
        NOW,
      ),
    ).rejects.toThrow("Answer a brief");

    const proposed = await executeBuilderEngagement("maya", deliverTo, db, NOW);
    expect(proposed.brief).toEqual({
      source: "ask",
      id: "dan-need",
      title: "A second pair of hands",
      description: "Priming the east wall before the weather turns.",
      deadline: "2026-12-20",
    });
    let record = await executeBuilderEngagement(
      "dan",
      confirm(proposed.id, 1),
      db,
      NOW,
    );
    record = await executeBuilderEngagement(
      "maya",
      {
        action: "deliver",
        id: record.id,
        expectedRevision: 2,
        text: "Primed",
        url: null,
      },
      db,
      NOW,
    );
    // Credit waits for the person's decision on the delivered work.
    expect(await listPartyCredits("dan", db)).toEqual([]);
    await expect(
      executeBuilderEngagement(
        "dan",
        {
          action: "request_changes",
          id: record.id,
          expectedRevision: 3,
          note: "",
        },
        db,
        NOW,
      ),
    ).rejects.toThrow("Say what should change");
    record = await executeBuilderEngagement(
      "dan",
      {
        action: "accept",
        id: record.id,
        expectedRevision: 3,
        note: "",
        showCredit: true,
      },
      db,
      NOW,
    );
    expect(record.state).toBe("accepted");
    expect(await listProjectCredits(project, db)).toEqual([
      expect.objectContaining({ label: "Built for", partyLabel: "Asked for" }),
    ]);
  });

  it("takes only a need ask the person published themselves, still open", async () => {
    const fixture = setup();
    const { db } = fixture;
    // An ask on Maya's own Project is not Dan's brief.
    await expect(
      executeBuilderEngagement(
        "maya",
        { ...deliverTo, briefId: "need-hands" },
        db,
        NOW,
      ),
    ).rejects.toThrow("no longer open");
    fixture.seed(
      "projectAskPublications/dan-need",
      ask(
        "dan-need",
        "dan",
        { ownerId: "dan", projectId: "stall" },
        { kind: "offer" },
      ),
    );
    await expect(
      executeBuilderEngagement("maya", deliverTo, db, NOW),
    ).rejects.toThrow("no longer open");
    fixture.seed(
      "projectAskPublications/dan-need",
      ask("dan-need", "dan", { ownerId: "dan", projectId: "stall" }),
    );
    await expect(
      executeBuilderEngagement(
        "maya",
        deliverTo,
        db,
        new Date("2026-12-22T12:00:00.000Z"),
      ),
    ).rejects.toThrow("no longer open");
  });
});

describe("a withdrawn Organization", () => {
  it("hides its credits and takes no new ones, while the record stays", async () => {
    const fixture = setup();
    const ORG = "organization:hub";
    const organization = organizationRecordFixture({
      id: ORG,
      slug: "the-hub",
      displayName: "The Hub",
      revision: 1,
    });
    fixture.seed(`organizationsV2/${ORG}`, organization);
    fixture.seed(
      `organizationsV2/${ORG}/grants/steward`,
      organizationGrantFixture({
        id: "steward",
        organizationId: ORG,
        subjectId: "steward",
        role: "steward",
      }),
    );
    const steward = {
      uid: "steward",
      email: "steward@example.org",
      emailVerified: true,
      isAdmin: false,
    };
    const proposed = await executeOrganizationEngagement(
      ORG,
      steward,
      {
        action: "propose",
        expectedRevision: 0,
        projectUrl: "/b/maya/mural-wall",
        role: "user",
        message: "",
        showCredit: true,
      },
      fixture.db,
      NOW,
    );
    await executeBuilderEngagement(
      "maya",
      confirm(proposed.id, 1),
      fixture.db,
      NOW,
    );
    expect(await listOrganizationCredits(ORG, fixture.db)).toHaveLength(1);
    expect(await listProjectCredits(project, fixture.db)).toHaveLength(1);

    // What withdrawOrganization writes: inactive and unclaimed, nothing else.
    fixture.seed(`organizationsV2/${ORG}`, {
      ...fixture.values.get(`organizationsV2/${ORG}`),
      lifecycle: "inactive",
      stewardship: "unclaimed",
    });
    expect(await listOrganizationCredits(ORG, fixture.db)).toEqual([]);
    expect(await listProjectCredits(project, fixture.db)).toEqual([]);
    expect(
      await listProfileCredits(
        [{ ...project, projectPath: "/b/maya/mural-wall" }],
        fixture.db,
      ),
    ).toEqual([]);
    expect(
      fixture.values.get(`projectEngagements/${proposed.id}`),
    ).toBeDefined();
    await expect(
      executeBuilderEngagement(
        "maya",
        {
          action: "propose",
          party: { kind: "organization", organizationId: ORG },
          project,
          role: "host",
          briefId: null,
          message: "",
          showCredit: true,
        },
        fixture.db,
        NOW,
      ),
    ).rejects.toThrow("isn't available");
  });
});

describe("public reads for agents", () => {
  afterEach(() => vi.unstubAllEnvs());

  async function agreed() {
    const fixture = setup();
    const proposed = await executeBuilderEngagement(
      "maya",
      namedHelper,
      fixture.db,
      NOW,
    );
    await executeBuilderEngagement(
      "dan",
      confirm(proposed.id, 1),
      fixture.db,
      NOW,
    );
    return fixture;
  }

  it("reads a project's credits and a builder's, on both sides, as the pages do", async () => {
    const { db } = await agreed();
    expect(await listPublicProjectCredits("maya", "mural-wall", db)).toEqual([
      expect.objectContaining({
        label: "Made with",
        party: expect.objectContaining({ id: "dan", name: "Dan Reyes" }),
      }),
    ]);
    const maya = await listPublicBuilderCredits("maya", db);
    expect(maya.onProjects).toHaveLength(1);
    expect(maya.asParty).toEqual([]);
    const dan = await listPublicBuilderCredits("@dan", db);
    expect(dan.onProjects).toEqual([]);
    expect(dan.asParty).toEqual([
      expect.objectContaining({
        partyLabel: "Helped make",
        builderName: "Maya",
      }),
    ]);
  });

  it("reads nothing while pages are closed, or when the profile or project is not public", async () => {
    const fixture = await agreed();
    const { db } = fixture;
    vi.stubEnv("PUBLIC_PROFILES_OPEN", "false");
    expect(await listPublicProjectCredits("maya", "mural-wall", db)).toEqual(
      [],
    );
    expect(await listPublicBuilderCredits("dan", db)).toEqual({
      onProjects: [],
      asParty: [],
    });
    vi.unstubAllEnvs();

    fixture.seed("builders/maya", {
      handle: "maya",
      name: "Maya",
      privacy: "link",
    });
    expect(await listPublicProjectCredits("maya", "mural-wall", db)).toEqual(
      [],
    );
    expect((await listPublicBuilderCredits("maya", db)).onProjects).toEqual([]);
    fixture.seed("builders/maya", {
      handle: "maya",
      name: "Maya",
      privacy: "public",
    });
    fixture.seed("builders/maya/projects/mural", {
      ...fixture.values.get("builders/maya/projects/mural"),
      privacy: "private",
    });
    expect(await listPublicProjectCredits("maya", "mural-wall", db)).toEqual(
      [],
    );
    expect((await listPublicBuilderCredits("maya", db)).onProjects).toEqual([]);
    expect(await listPublicBuilderCredits("nobody", db)).toEqual({
      onProjects: [],
      asParty: [],
    });
  });
});
