import { describe, expect, it } from "vitest";

import { builderEngagementCommandSchema } from "./contracts";
import {
  engagementId,
  executeBuilderEngagement,
  executeOrganizationEngagement,
  listOrganizationCredits,
  listOrganizationEngagementViews,
  listOrganizationEngagements,
  listProjectCredits,
  listProjectCreditsForHandle,
  listProfileCredits,
  listProjectEngagements,
  parseProjectPath,
} from "./service";

import {
  BuildConflict,
  BuildForbidden,
  BuildInvalid,
} from "@/lib/operationErrors";
import type { NetworkSubject } from "@/lib/http/networkAuth";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "@/organizations/testFixtures";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date("2026-10-07T15:00:00.000Z");
const ORG = "organization:hub";
const steward: NetworkSubject = {
  uid: "steward",
  email: "steward@example.org",
  emailVerified: true,
  isAdmin: false,
};
const outsider: NetworkSubject = { ...steward, uid: "outsider" };
const project = { ownerId: "maker", projectId: "p1" };

function setup(options: { privacy?: string; orgLifecycle?: string } = {}) {
  const fixture = createFirestoreFixture();
  fixture.seed(
    `organizationsV2/${ORG}`,
    organizationRecordFixture({
      id: ORG,
      slug: "the-hub",
      displayName: "The Hub",
      revision: 1,
      lifecycle: (options.orgLifecycle ?? "active") as "active",
    }),
  );
  fixture.seed(
    `organizationsV2/${ORG}/grants/steward`,
    organizationGrantFixture({
      id: "steward",
      organizationId: ORG,
      subjectId: steward.uid,
      role: "steward",
    }),
  );
  fixture.seed(`organizationsV2/${ORG}/offerings/brief`, {
    id: "brief",
    organizationId: ORG,
    title: "Booking page",
    kind: "project",
    description: "A page where neighbors book the community room.",
    audience: "Builders",
    action: "Volunteer",
    url: "https://hub.example/booking",
    deadline: "2026-12-01T00:00:00.000Z",
    maintainerId: null,
    state: "published",
    revision: 2,
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
    publishedAt: NOW.toISOString(),
    publishedFields: {
      title: "Booking page",
      kind: "project",
      description: "A page where neighbors book the community room.",
      audience: "Builders",
      action: "Volunteer",
      url: "https://hub.example/booking",
      deadline: "2026-12-01T00:00:00.000Z",
      maintainerId: null,
    },
    clicks: 0,
  });
  fixture.seed("builders/maker", {
    handle: "maker",
    name: "Maker",
    privacy: "public",
  });
  fixture.seed("builders/helper", { handle: "helper", name: "Helper" });
  fixture.seed("builders/partner", { handle: "partner", name: "Partner" });
  fixture.seed("builders/maker/projects/p1", {
    title: "Room booking",
    privacy: options.privacy ?? "public",
    slug: "room-booking",
    coOwnerIds: ["partner"],
    collaboratorIds: ["helper"],
  });
  return fixture;
}

const answerBrief = {
  action: "propose" as const,
  expectedRevision: 0,
  party: { kind: "organization" as const, organizationId: ORG },
  project,
  role: "requester" as const,
  briefId: "brief",
  message: "We can have a first version in two Tuesdays.",
  showCredit: true,
};

describe("project engagements", () => {
  it("runs a brief from proposal to accepted, publicly credited work", async () => {
    const { db } = setup();
    let record = await executeBuilderEngagement("maker", answerBrief, db, NOW);
    expect(record).toMatchObject({
      state: "proposed",
      role: "requester",
      partyKind: "organization",
      partyId: ORG,
      brief: { source: "offering", id: "brief", title: "Booking page" },
      credit: { project: true, party: false },
    });
    expect(record.id).toBe(
      engagementId({
        partyKind: "organization",
        partyId: ORG,
        ...project,
        role: "requester",
      }),
    );

    record = await executeOrganizationEngagement(
      ORG,
      steward,
      {
        action: "confirm",
        id: record.id,
        expectedRevision: 1,
        note: "",
        showCredit: true,
      },
      db,
      NOW,
    );
    expect(record.state).toBe("active");

    record = await executeBuilderEngagement(
      "partner",
      {
        action: "update",
        id: record.id,
        expectedRevision: 2,
        text: "Calendar works",
        url: null,
      },
      db,
      NOW,
    );
    record = await executeBuilderEngagement(
      "maker",
      {
        action: "deliver",
        id: record.id,
        expectedRevision: 3,
        text: "Ready",
        url: "https://room.example",
      },
      db,
      NOW,
    );
    expect(record.state).toBe("delivered");

    await expect(
      executeOrganizationEngagement(
        ORG,
        steward,
        {
          action: "request_changes",
          id: record.id,
          expectedRevision: 4,
          note: "",
        },
        db,
        NOW,
      ),
    ).rejects.toThrow("Say what should change");
    record = await executeOrganizationEngagement(
      ORG,
      steward,
      {
        action: "request_changes",
        id: record.id,
        expectedRevision: 4,
        note: "Add a cancel button",
      },
      db,
      NOW,
    );
    expect(record.state).toBe("active");
    record = await executeBuilderEngagement(
      "maker",
      {
        action: "deliver",
        id: record.id,
        expectedRevision: 5,
        text: "Cancel added",
        url: null,
      },
      db,
      NOW,
    );

    expect(await listOrganizationCredits(ORG, db)).toEqual([]);
    record = await executeOrganizationEngagement(
      ORG,
      steward,
      {
        action: "accept",
        id: record.id,
        expectedRevision: 6,
        note: "Thank you",
      },
      db,
      NOW,
    );
    expect(record).toMatchObject({
      state: "accepted",
      acceptedAt: NOW.toISOString(),
    });
    expect(record.updates).toHaveLength(1);

    const credits = await listOrganizationCredits(ORG, db);
    expect(credits).toEqual([
      expect.objectContaining({
        label: "Built for",
        party: {
          kind: "organization",
          id: ORG,
          name: "The Hub",
          path: "/organizations/the-hub",
        },
        projectPath: "/b/maker/room-booking",
        creditedAt: NOW.toISOString(),
      }),
    ]);
    expect(await listProjectCredits(project, db)).toHaveLength(1);

    await expect(
      executeOrganizationEngagement(
        ORG,
        steward,
        { action: "end", id: record.id, expectedRevision: 7, note: "" },
        db,
        NOW,
      ),
    ).rejects.toThrow("accepted");
  });

  it("lets either side withdraw public credit, and hides credit when a side stops being public", async () => {
    const fixture = setup();
    const { db } = fixture;
    let record = await executeOrganizationEngagement(
      ORG,
      steward,
      {
        action: "propose",
        expectedRevision: 0,
        projectUrl: "https://buffaloprojects.com/b/maker/room-booking",
        role: "user",
        message: "We use this every week.",
        showCredit: true,
      },
      db,
      NOW,
    );
    expect(record).toMatchObject({ state: "proposed", brief: null });
    record = await executeBuilderEngagement(
      "maker",
      {
        action: "confirm",
        id: record.id,
        expectedRevision: 1,
        note: "",
        showCredit: true,
      },
      db,
      NOW,
    );
    expect((await listProjectCredits(project, db))[0]?.label).toBe("Used by");

    record = await executeBuilderEngagement(
      "maker",
      { action: "credit", id: record.id, expectedRevision: 2, show: false },
      db,
      NOW,
    );
    expect(await listProjectCredits(project, db)).toEqual([]);
    record = await executeBuilderEngagement(
      "maker",
      { action: "credit", id: record.id, expectedRevision: 3, show: true },
      db,
      NOW,
    );
    expect(await listOrganizationCredits(ORG, db)).toHaveLength(1);

    fixture.seed("builders/maker/projects/p1", {
      ...fixture.values.get("builders/maker/projects/p1"),
      privacy: "private",
    });
    expect(await listOrganizationCredits(ORG, db)).toEqual([]);
    expect(await listProjectCredits(project, db)).toEqual([]);

    fixture.seed("builders/maker/projects/p1", {
      ...fixture.values.get("builders/maker/projects/p1"),
      privacy: "public",
    });
    fixture.seed(`organizationsV2/${ORG}`, {
      ...fixture.values.get(`organizationsV2/${ORG}`),
      lifecycle: "inactive",
    });
    expect(await listProjectCredits(project, db)).toEqual([]);
  });

  it("keeps each side inside its own authority", async () => {
    const { db } = setup();
    await expect(
      executeBuilderEngagement("helper", answerBrief, db, NOW),
    ).rejects.toBeInstanceOf(BuildForbidden);
    await expect(
      executeBuilderEngagement("stranger", answerBrief, db, NOW),
    ).rejects.toBeInstanceOf(BuildForbidden);

    const record = await executeBuilderEngagement(
      "maker",
      answerBrief,
      db,
      NOW,
    );
    await expect(
      executeBuilderEngagement(
        "maker",
        { action: "confirm", id: record.id, expectedRevision: 1, note: "" },
        db,
        NOW,
      ),
    ).rejects.toThrow("can't be changed");
    await expect(
      executeOrganizationEngagement(
        ORG,
        outsider,
        { action: "confirm", id: record.id, expectedRevision: 1, note: "" },
        db,
        NOW,
      ),
    ).rejects.toThrow("Organization unavailable");
    await expect(
      listOrganizationEngagements(ORG, outsider, db),
    ).rejects.toThrow("Organization unavailable");
    await expect(
      executeOrganizationEngagement(
        ORG,
        { ...steward, emailVerified: false },
        { action: "confirm", id: record.id, expectedRevision: 1, note: "" },
        db,
        NOW,
      ),
    ).rejects.toThrow("Organization unavailable");
    await expect(
      executeBuilderEngagement(
        "maker",
        {
          action: "update",
          id: record.id,
          expectedRevision: 1,
          text: "early",
          url: null,
        },
        db,
        NOW,
      ),
    ).rejects.toBeInstanceOf(BuildInvalid);

    expect(await listOrganizationEngagements(ORG, steward, db)).toHaveLength(1);
    expect(await listProjectEngagements("partner", project, db)).toHaveLength(
      1,
    );
    // A collaborator may edit, but what the two sides said is not theirs to read.
    await expect(
      listProjectEngagements("helper", project, db),
    ).rejects.toBeInstanceOf(BuildForbidden);
    await expect(
      listProjectEngagements("stranger", project, db),
    ).rejects.toBeInstanceOf(BuildForbidden);
  });

  it("rejects stale revisions and duplicate open proposals", async () => {
    const { db } = setup();
    const record = await executeBuilderEngagement(
      "maker",
      answerBrief,
      db,
      NOW,
    );
    await expect(
      executeBuilderEngagement("maker", answerBrief, db, NOW),
    ).rejects.toBeInstanceOf(BuildConflict);
    await expect(
      executeBuilderEngagement(
        "maker",
        { ...answerBrief, expectedRevision: 1 },
        db,
        NOW,
      ),
    ).rejects.toThrow("already open");
    const withdrawn = await executeBuilderEngagement(
      "maker",
      { action: "withdraw", id: record.id, expectedRevision: 1, note: "" },
      db,
      NOW,
    );
    const reopened = await executeBuilderEngagement(
      "maker",
      { ...answerBrief, expectedRevision: withdrawn.revision },
      db,
      NOW,
    );
    expect(reopened).toMatchObject({ state: "proposed", revision: 3 });
  });

  it("only answers open, published project briefs", async () => {
    const fixture = setup();
    const { db } = fixture;
    await expect(
      executeBuilderEngagement(
        "maker",
        { ...answerBrief, briefId: null },
        db,
        NOW,
      ),
    ).rejects.toThrow("Answer a brief");
    await expect(
      executeBuilderEngagement(
        "maker",
        { ...answerBrief, role: "host" },
        db,
        NOW,
      ),
    ).rejects.toThrow("requested work");
    await expect(
      executeBuilderEngagement(
        "maker",
        answerBrief,
        db,
        new Date("2026-12-02T00:00:00.000Z"),
      ),
    ).rejects.toThrow("deadline has passed");

    const brief = fixture.values.get(`organizationsV2/${ORG}/offerings/brief`);
    fixture.seed(`organizationsV2/${ORG}/offerings/brief`, {
      ...brief,
      state: "closed",
    });
    await expect(
      executeBuilderEngagement("maker", answerBrief, db, NOW),
    ).rejects.toThrow("no longer open");
    fixture.seed(`organizationsV2/${ORG}/offerings/brief`, {
      ...brief,
      publishedFields: null,
      state: "draft",
    });
    await expect(
      executeBuilderEngagement("maker", answerBrief, db, NOW),
    ).rejects.toThrow("no longer open");
  });

  it("only lets organizations find public projects from a link", async () => {
    const { db } = setup({ privacy: "private" });
    await expect(
      executeOrganizationEngagement(
        ORG,
        steward,
        {
          action: "propose",
          expectedRevision: 0,
          projectUrl: "/b/maker/room-booking",
          role: "attester",
          message: "",
          showCredit: true,
        },
        db,
        NOW,
      ),
    ).rejects.toThrow("public Buffalo Projects project page");
    await expect(
      executeOrganizationEngagement(
        ORG,
        steward,
        {
          action: "propose",
          expectedRevision: 0,
          projectUrl: "https://elsewhere.example/projects/1",
          role: "attester",
          message: "",
          showCredit: true,
        },
        db,
        NOW,
      ),
    ).rejects.toThrow("public Buffalo Projects project page");
  });

  it("refuses builders proposing to an organization nobody manages", async () => {
    const fixture = setup();
    fixture.seed(`organizationsV2/${ORG}`, {
      ...fixture.values.get(`organizationsV2/${ORG}`),
      stewardship: "unclaimed",
    });
    await expect(
      executeBuilderEngagement("maker", answerBrief, fixture.db, NOW),
    ).rejects.toThrow("Nobody manages this organization");
  });

  it("refuses builders proposing to an organization that isn't public", async () => {
    const { db } = setup({ orgLifecycle: "inactive" });
    await expect(
      executeBuilderEngagement("maker", answerBrief, db, NOW),
    ).rejects.toThrow("isn't available");
  });
});

describe("profile credits", () => {
  it("keeps an admitted co-owner URL usable with a private storage owner and retracts it on removal", async () => {
    const fixture = setup();
    fixture.seed("builders/partner", {
      handle: "partner",
      name: "Partner",
      privacy: "public",
    });
    fixture.seed("builders/maker/projects/p1", {
      ...fixture.values.get("builders/maker/projects/p1"),
      ownerPageVisible: ["partner"],
    });
    const confirmed = await confirmedUse(fixture.db);
    fixture.seed("builders/maker", {
      handle: "maker",
      name: "Maker",
      privacy: "private",
    });
    expect(
      await listProjectCreditsForHandle("partner", "room-booking", fixture.db),
    ).toEqual([
      expect.objectContaining({ projectPath: "/b/partner/room-booking" }),
    ]);
    const proposed = await executeOrganizationEngagement(
      ORG,
      steward,
      {
        action: "propose",
        expectedRevision: 0,
        projectUrl: "/b/partner/room-booking",
        role: "attester",
        message: "",
        showCredit: true,
      },
      fixture.db,
      NOW,
    );
    expect(proposed).toMatchObject({ ownerId: "maker", projectId: "p1" });
    fixture.seed("builders/maker/projects/p1", {
      ...fixture.values.get("builders/maker/projects/p1"),
      ownerPageVisible: [],
    });
    expect(
      await listProjectCreditsForHandle("partner", "room-booking", fixture.db),
    ).toEqual([]);
    await expect(
      executeOrganizationEngagement(
        ORG,
        steward,
        {
          action: "propose",
          expectedRevision: 0,
          projectUrl: "/b/partner/room-booking",
          role: "host",
          message: "",
          showCredit: false,
        },
        fixture.db,
        NOW,
      ),
    ).rejects.toThrow("public Buffalo Projects project page");
    fixture.seed("builders/maker/projects/p1", {
      ...fixture.values.get("builders/maker/projects/p1"),
      coOwnerIds: [],
      ownerPageVisible: ["partner"],
    });
    expect(
      await listProjectCreditsForHandle("partner", "room-booking", fixture.db),
    ).toEqual([]);
    fixture.seed("builders/maker/projects/p1", {
      ...fixture.values.get("builders/maker/projects/p1"),
      coOwnerIds: ["partner"],
      ownerPageVisible: ["partner"],
    });
    await executeBuilderEngagement(
      "maker",
      {
        action: "credit",
        id: confirmed.id,
        expectedRevision: confirmed.revision,
        show: false,
      },
      fixture.db,
      NOW,
    );
    expect(
      await listProjectCreditsForHandle("partner", "room-booking", fixture.db),
    ).toEqual([]);
  });
  const visible = [{ ownerId: "maker", projectId: "p1" }];

  async function confirmedUse(db: ReturnType<typeof setup>["db"]) {
    const proposed = await executeOrganizationEngagement(
      ORG,
      steward,
      {
        action: "propose",
        expectedRevision: 0,
        projectUrl: "/b/maker/room-booking",
        role: "user",
        message: "",
        showCredit: true,
      },
      db,
      NOW,
    );
    return executeBuilderEngagement(
      "maker",
      {
        action: "confirm",
        id: proposed.id,
        expectedRevision: 1,
        note: "",
        showCredit: true,
      },
      db,
      NOW,
    );
  }

  it("credits a visible public Project once both sides agree", async () => {
    const { db } = setup();
    await confirmedUse(db);
    expect(await listProfileCredits(visible, db)).toEqual([
      expect.objectContaining({
        label: "Used by",
        party: expect.objectContaining({
          name: "The Hub",
          path: "/organizations/the-hub",
        }),
        projectPath: "/b/maker/room-booking",
      }),
    ]);
    // Only Projects the profile reader can already see are considered.
    expect(await listProfileCredits([], db)).toEqual([]);
    expect(
      await listProfileCredits([{ ownerId: "maker", projectId: "p2" }], db),
    ).toEqual([]);
  });

  it("uses an admitted co-owner page path when the storage owner's profile is private", async () => {
    const fixture = setup();
    const record = await confirmedUse(fixture.db);
    fixture.seed("builders/maker", {
      handle: "maker",
      name: "Maker",
      privacy: "private",
    });
    const admitted = [{ ...project, projectPath: "/b/partner/room-booking" }];
    expect(await listProfileCredits(admitted, fixture.db)).toEqual([
      expect.objectContaining({ projectPath: "/b/partner/room-booking" }),
    ]);
    fixture.seed("builders/maker/projects/p1", {
      ...fixture.values.get("builders/maker/projects/p1"),
      privacy: "private",
    });
    expect(await listProfileCredits(admitted, fixture.db)).toEqual([]);
    fixture.seed("builders/maker/projects/p1", {
      ...fixture.values.get("builders/maker/projects/p1"),
      privacy: "public",
    });
    await executeBuilderEngagement(
      "maker",
      {
        action: "credit",
        id: record.id,
        expectedRevision: record.revision,
        show: false,
      },
      fixture.db,
      NOW,
    );
    expect(await listProfileCredits(admitted, fixture.db)).toEqual([]);
  });

  it("shows nothing for a private or link-only Project", async () => {
    for (const privacy of ["private", "link"]) {
      const fixture = setup();
      await confirmedUse(fixture.db);
      fixture.seed("builders/maker/projects/p1", {
        ...fixture.values.get("builders/maker/projects/p1"),
        privacy,
        shareToken: "project-token",
      });
      expect(await listProfileCredits(visible, fixture.db)).toEqual([]);
    }
  });

  it("shows nothing for declined, unconfirmed or hidden credit", async () => {
    const declined = setup();
    const proposed = await executeOrganizationEngagement(
      ORG,
      steward,
      {
        action: "propose",
        expectedRevision: 0,
        projectUrl: "/b/maker/room-booking",
        role: "attester",
        message: "",
        showCredit: true,
      },
      declined.db,
      NOW,
    );
    expect(await listProfileCredits(visible, declined.db)).toEqual([]);
    await executeBuilderEngagement(
      "maker",
      {
        action: "decline",
        id: proposed.id,
        expectedRevision: 1,
        note: "",
      },
      declined.db,
      NOW,
    );
    expect(await listProfileCredits(visible, declined.db)).toEqual([]);

    const hidden = setup();
    const record = await confirmedUse(hidden.db);
    await executeOrganizationEngagement(
      ORG,
      steward,
      { action: "credit", id: record.id, expectedRevision: 2, show: false },
      hidden.db,
      NOW,
    );
    expect(await listProfileCredits(visible, hidden.db)).toEqual([]);
  });

  it("keeps a link-only profile's credits off the Organization page", async () => {
    const fixture = setup();
    await confirmedUse(fixture.db);
    fixture.seed("builders/maker", {
      ...fixture.values.get("builders/maker"),
      privacy: "link",
    });
    // The profile reader already holds the profile's link token.
    expect(await listProfileCredits(visible, fixture.db)).toHaveLength(1);
    // An anonymous Organization page reader does not.
    expect(await listOrganizationCredits(ORG, fixture.db)).toEqual([]);
  });

  it("keeps an unlisted public profile's credits off the Organization page", async () => {
    const fixture = setup();
    await confirmedUse(fixture.db);
    fixture.seed("builders/maker", {
      ...fixture.values.get("builders/maker"),
      showInDirectory: false,
    });
    expect(await listProfileCredits(visible, fixture.db)).toHaveLength(1);
    expect(await listOrganizationCredits(ORG, fixture.db)).toEqual([]);
  });

  it("lets an Organization viewer read engagements but not act", async () => {
    const fixture = setup();
    const record = await confirmedUse(fixture.db);
    const viewer: NetworkSubject = { ...steward, uid: "viewer" };
    fixture.seed(
      `organizationsV2/${ORG}/grants/viewer`,
      organizationGrantFixture({
        id: "viewer",
        organizationId: ORG,
        subjectId: viewer.uid,
        role: "viewer",
      }),
    );
    expect(
      await listOrganizationEngagements(ORG, viewer, fixture.db),
    ).toHaveLength(1);
    await expect(
      executeOrganizationEngagement(
        ORG,
        viewer,
        { action: "end", id: record.id, expectedRevision: 2, note: "" },
        fixture.db,
        NOW,
      ),
    ).rejects.toThrow("Organization unavailable");
  });
});

describe("credits signed by both sides", () => {
  const sayWorked = {
    action: "propose" as const,
    expectedRevision: 0,
    party: { kind: "organization" as const, organizationId: ORG },
    project,
    role: "host" as const,
    briefId: null,
    message: "Ran the booking pilot with their front desk.",
    showCredit: true,
  };

  it("shows the Organization's team who is waiting, in the builder's words", async () => {
    const { db } = setup();
    await executeBuilderEngagement("maker", sayWorked, db, NOW);
    const views = await listOrganizationEngagementViews(ORG, steward, db);
    expect(views).toEqual([
      expect.objectContaining({
        state: "proposed",
        viewer: "party",
        counterpart: { name: "Maker", path: "/b/maker" },
        projectPath: "/b/maker/room-booking",
        proposal: expect.objectContaining({
          message: "Ran the booking pilot with their front desk.",
        }),
        confirmedAt: null,
      }),
    ]);
    // Nothing is public while it waits.
    expect(await listOrganizationCredits(ORG, db)).toEqual([]);
    expect(await listProjectCredits(project, db)).toEqual([]);
  });

  it("never shows a person without a grant, nor lets them answer", async () => {
    const { db } = setup();
    const record = await executeBuilderEngagement("maker", sayWorked, db, NOW);
    await expect(
      listOrganizationEngagementViews(ORG, outsider, db),
    ).rejects.toThrow("Organization unavailable.");
    await expect(
      executeOrganizationEngagement(
        ORG,
        outsider,
        {
          action: "confirm",
          id: record.id,
          expectedRevision: 1,
          note: "",
          showCredit: true,
        },
        db,
      ),
    ).rejects.toThrow("Organization unavailable.");
  });

  it("puts a confirmed credit on both pages, and takes it off both when either side withdraws", async () => {
    const { db } = setup();
    const record = await executeBuilderEngagement("maker", sayWorked, db, NOW);
    const confirmed = await executeOrganizationEngagement(
      ORG,
      steward,
      {
        action: "confirm",
        id: record.id,
        expectedRevision: 1,
        note: "",
        showCredit: true,
      },
      db,
    );
    expect(confirmed.state).toBe("active");
    const onOrganization = await listOrganizationCredits(ORG, db);
    expect(onOrganization).toEqual([
      expect.objectContaining({
        builderName: "Maker",
        party: expect.objectContaining({ name: "The Hub" }),
      }),
    ]);
    expect(await listProjectCredits(project, db)).toHaveLength(1);

    // The builder takes it back: it leaves both pages.
    await executeBuilderEngagement(
      "maker",
      {
        action: "credit",
        id: record.id,
        expectedRevision: confirmed.revision,
        show: false,
      },
      db,
      NOW,
    );
    expect(await listOrganizationCredits(ORG, db)).toEqual([]);
    expect(await listProjectCredits(project, db)).toEqual([]);
  });

  it("lets the Organization take back a credit it signed, and decline one it never did", async () => {
    const { db } = setup();
    const record = await executeBuilderEngagement("maker", sayWorked, db, NOW);
    const confirmed = await executeOrganizationEngagement(
      ORG,
      steward,
      {
        action: "confirm",
        id: record.id,
        expectedRevision: 1,
        note: "",
        showCredit: true,
      },
      db,
    );
    await executeOrganizationEngagement(
      ORG,
      steward,
      {
        action: "credit",
        id: record.id,
        expectedRevision: confirmed.revision,
        show: false,
      },
      db,
    );
    expect(await listOrganizationCredits(ORG, db)).toEqual([]);
    expect(await listProjectCredits(project, db)).toEqual([]);

    const other = await executeBuilderEngagement(
      "maker",
      { ...sayWorked, role: "user" as const },
      db,
      NOW,
    );
    const declined = await executeOrganizationEngagement(
      ORG,
      steward,
      {
        action: "decline",
        id: other.id,
        expectedRevision: 1,
        note: "",
      },
      db,
    );
    expect(declined.state).toBe("declined");
    // Declined work leaves the team's list; the taken-back one is still moving.
    expect(
      (await listOrganizationEngagementViews(ORG, steward, db)).map(
        (view) => view.id,
      ),
    ).toEqual([record.id]);
  });
});

describe("parseProjectPath", () => {
  it("reads public project links", () => {
    expect(
      parseProjectPath("https://buffaloprojects.com/b/maker/room-booking"),
    ).toEqual({
      handle: "maker",
      projectRef: "room-booking",
    });
    expect(parseProjectPath("/b/maker/room-booking?x=1")).toEqual({
      handle: "maker",
      projectRef: "room-booking",
    });
    expect(parseProjectPath("/organizations/x")).toBeNull();
    expect(parseProjectPath("/b/maker")).toBeNull();
  });
});

describe("command contracts", () => {
  it("requires an explicit public-credit choice on proposals", () => {
    const { showCredit: _omitted, ...withoutChoice } = answerBrief;
    expect(
      builderEngagementCommandSchema.safeParse(withoutChoice).success,
    ).toBe(false);
    expect(
      builderEngagementCommandSchema.safeParse({
        action: "update",
        id: "x",
        expectedRevision: 1,
        text: "hi",
        url: "javascript:alert(1)",
      }).success,
    ).toBe(false);
  });
});
