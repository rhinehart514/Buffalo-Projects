// @vitest-environment node
import { handoffCreateSchema } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { ACCOUNT_DOCUMENTS, ACCOUNT_LINKS } from "../deletion";
import { RECORD_HOLDINGS } from "../recordPersonalData";

import { RECORD_COLLECTIONS } from "@/projectRecord/collectionsStore";
import { createHandoff, createSteps } from "@/projectRecord/handoffStore";
import { changeSharedBoard } from "@/projectRecord/sharedBoardsStore";
import {
  changeProjectMembers,
  createProject,
  leaveProjectRecords,
  personGrant,
} from "@/projectRecord/store";
import { linkProjectToTeam } from "@/projectRecord/teamLinksStore";
import { createTeam, departTeams, syncTeam } from "@/teams/store";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date("2026-12-21T17:00:00Z");
const bo = personGrant("bo");

const collections = Object.entries(RECORD_COLLECTIONS);
const holdings = new Map(Object.entries(RECORD_HOLDINGS));

/** Bo's projects, with Ana named in every collection she is taken out of. */
async function worldWithAna() {
  const { db, values, seed } = createFirestoreFixture();
  const { id } = await createProject(
    db,
    bo,
    { name: "Kiln", line: "", status: "active", clientId: "kiln" },
    NOW,
  );
  const { boardId } = await changeSharedBoard(
    db,
    "bo",
    { action: "create", name: "Ours", projectIds: [id] },
    NOW,
  );
  const { token } = await changeSharedBoard(
    db,
    "bo",
    {
      action: "invite",
      boardId: boardId!,
      role: "editor",
      grants: [{ projectId: id, role: "contributor" }],
    },
    NOW,
  );
  await changeSharedBoard(db, "ana", { action: "accept", token: token! }, NOW);
  await createHandoff(
    db,
    bo,
    id,
    handoffCreateSchema.parse({
      clientId: "h1",
      ask: "Write the launch post",
      to: { kind: "person", id: "ana" },
    }),
    NOW,
  );

  await createSteps(
    db,
    bo,
    {
      checkIn: "2026-12-15",
      steps: [
        { projectId: id, ask: "Glaze", to: { kind: "person", id: "ana" } },
      ],
    },
    NOW,
  );

  const team = await createTeam(db, "bo", "Potters", NOW);
  seed(`teamMembers/${team.id}_ana`, {
    teamId: team.id,
    uid: "ana",
    role: "member",
    joinedAt: NOW.toISOString(),
  });
  const loom = await createProject(
    db,
    bo,
    { name: "Loom", line: "", status: "active", clientId: "loom" },
    NOW,
  );
  await linkProjectToTeam(db, bo, loom.id, team.id, NOW);
  await syncTeam(db, team.id, { now: NOW });

  seed(
    `${RECORD_COLLECTIONS.projects}/${loom.id}/${RECORD_COLLECTIONS.briefReads}/ana`,
    {
      holderId: "ana",
    },
  );
  seed(`${RECORD_COLLECTIONS.signals}/s1`, { recipient: "p:ana" });
  seed(`${RECORD_COLLECTIONS.handoffRoutes}/r1`, { involved: ["ana"] });
  seed(`${RECORD_COLLECTIONS.handoffRules}/project_${id}`, {
    scope: { kind: "project", id },
    on: { quiet: { by: "ana", at: NOW.toISOString() } },
    people: ["ana"],
  });
  // One he started and left to her, with Cy on it too.
  const shed = await createProject(
    db,
    bo,
    { name: "Shed", line: "", status: "active", clientId: "shed" },
    NOW,
  );
  const add = { ana: "owner", cy: "owner" } as const;
  await changeProjectMembers(db, bo, shed.id, { add }, NOW);
  await changeProjectMembers(db, bo, shed.id, { remove: ["bo"] }, NOW);

  /** The collections whose documents name Ana, by path or in a field. */
  const naming = () => {
    const found = new Set<string>();
    for (const [path, data] of values) {
      const [collection = "", document = ""] = path.split("/").slice(-2);
      if (/\bana\b/u.test(JSON.stringify([document, data]))) {
        found.add(collection);
      }
    }
    return found;
  };
  return { db, naming };
}

describe("what the project record keeps about a person", () => {
  it("has an answer for every collection", () => {
    expect(
      collections.filter(([key]) => !holdings.has(key)),
      "Say in RECORD_HOLDINGS what account deletion does with this collection.",
    ).toEqual([]);
  });

  it("deletes the person's own documents through the account's lists", () => {
    const deleted = new Set([
      ...ACCOUNT_DOCUMENTS,
      ...ACCOUNT_LINKS.map((link) => link.collection),
    ]);
    const own = collections.filter(([key]) =>
      ["document", "linked"].includes(holdings.get(key)?.person ?? ""),
    );
    expect(own.length).toBeGreaterThan(0);
    expect(own.filter(([, name]) => !deleted.has(name))).toEqual([]);
  });

  it("takes them out of every collection it says it does", async () => {
    const { db, naming } = await worldWithAna();
    const takenOut = collections.flatMap(([key, name]) =>
      holdings.get(key)?.person === "takenOut" ? [name] : [],
    );
    const before = naming();
    expect(
      takenOut.filter((name) => !before.has(name)),
      "Name Ana in this collection above, so leaving it is tried.",
    ).toEqual([]);

    await leaveProjectRecords(db, "ana", NOW);
    await departTeams(db, "ana");

    const after = naming();
    expect(takenOut.filter((name) => after.has(name))).toEqual([]);
  });
});
