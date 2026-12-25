// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  draftAgentRole,
  readAgentRoles,
  type AgentRolesDependencies,
} from "./agentRoles";
import { keptOrganizations } from "./keptOrganizations";
import { createOrganizationOfferings } from "./offerings";
import { readTeamOnPage } from "./teamOnPage";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "@/organizationRecord/testFixtures";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const diner = organizationRecordFixture({
  id: "organization:diner",
  slug: "lakeside-diner",
  displayName: "Lakeside Diner",
});
const bakery = organizationRecordFixture({
  id: "organization:bakery",
  slug: "elm-bakery",
  displayName: "Elm Bakery",
});
const olive = {
  uid: "olive",
  email: "olive@lakesidediner.example",
  emailVerified: true,
  isAdmin: false,
};
const cook = {
  title: "Line Cook",
  description: "Breakfast shift, five mornings a week.",
  pay: "$19 an hour",
  apply: "jobs@lakesidediner.example",
};

async function setup(keeps: readonly (typeof diner)[] = [diner]) {
  const { db } = createFirestoreFixture();
  for (const organization of [diner, bakery]) {
    await db.doc(`organizationsV2/${organization.id}`).set(organization);
  }
  for (const { id } of keeps) {
    await db.doc(`organizationsV2/${id}/grants/g1`).set(
      organizationGrantFixture({
        id: "g1",
        organizationId: id,
        subjectId: olive.uid,
      }),
    );
  }
  const offerings = createOrganizationOfferings(db);
  const dependencies: AgentRolesDependencies = {
    kept: (uid) => keptOrganizations(db, uid),
    team: (id, person) => readTeamOnPage(id, person, db),
    page: () => Promise.resolve(null),
    read: (text) =>
      Promise.resolve(
        text.startsWith("https://")
          ? { status: "unread" as const, why: "several" as const }
          : {
              status: "read" as const,
              posting: {
                title: { value: "Line Cook", quote: "Line Cook" },
                employer: null,
                pay: null,
                location: null,
                apply: null,
                description: text,
              },
            },
      ),
    save: offerings.mutate,
  };
  return { dependencies, offerings };
}

describe("jobs an agent reads and drafts", () => {
  it("drafts for the team only, and the same title is the same draft", async () => {
    const { dependencies, offerings } = await setup();
    const first = await draftAgentRole(olive, cook, dependencies);
    expect(first).toMatchObject({
      drafted: true,
      role: { title: "Line Cook", pay: "$19 an hour" },
      post: "https://buffaloprojects.com/organizations/lakeside-diner",
    });
    await draftAgentRole(
      olive,
      { ...cook, title: "line cook", pay: "$21 an hour" },
      dependencies,
    );

    expect(await offerings.list(diner.id)).toEqual([]);
    const [organization] = await readAgentRoles(olive, dependencies);
    expect(organization?.roles).toEqual([
      {
        title: "line cook",
        state: "draft",
        standing: "a draft only your team sees",
        link: null,
      },
    ]);
    const [draft] = await offerings.list(diner.id, olive);
    expect(draft).toMatchObject({ pay: "$21 an hour", revision: 2 });
  });

  it("asks for what the posting left out and saves nothing", async () => {
    const { dependencies, offerings } = await setup();
    const answer = await draftAgentRole(
      olive,
      { pasted: "Line Cook. Breakfast shift." },
      dependencies,
    );
    expect(answer).toMatchObject({ drafted: false });
    expect(answer.drafted ? [] : answer.missing).toContain(
      "where people apply: a link, an email or a phone number",
    );
    expect(await offerings.list(diner.id, olive)).toEqual([]);
  });

  it("asks which organization when there are two, and refuses one they don't keep", async () => {
    const both = await setup([diner, bakery]);
    expect(await draftAgentRole(olive, cook, both.dependencies)).toMatchObject({
      drafted: false,
      missing: ["which organization it is for (organizationId)"],
    });
    const one = await setup();
    expect(
      await draftAgentRole(
        olive,
        { ...cook, organizationId: bakery.id },
        one.dependencies,
      ),
    ).toMatchObject({ drafted: false });
    expect(await one.offerings.list(bakery.id)).toEqual([]);
  });

  it("reads nothing for someone who keeps no page", async () => {
    const { dependencies } = await setup([]);
    expect(await readAgentRoles(olive, dependencies)).toEqual([]);
    expect(await draftAgentRole(olive, cook, dependencies)).toMatchObject({
      drafted: false,
      missing: [],
    });
  });
});
