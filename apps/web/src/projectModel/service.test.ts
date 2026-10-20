// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  changeProjectModel,
  projectModelEnabledBuilders,
  projectModelEnabledForProject,
  readProjectModel,
} from "./service";

import { BuildForbidden, BuildInvalid } from "@/building/store";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const project = { ownerId: "jacob", projectId: "bp" };
const now = new Date("2026-10-19T12:00:00Z");
const previousList = process.env["PROJECT_MODEL_BUILDER_IDS"];

function setup() {
  const fixture = createFirestoreFixture();
  for (const id of ["jacob", "marshall", "noah", "stranger", "dana"]) {
    fixture.seed(`builders/${id}`, { name: id });
  }
  fixture.seed("builders/jacob/projects/bp", {
    title: "Buffalo Projects",
    privacy: "private",
    coOwnerIds: ["marshall"],
    collaboratorIds: ["noah"],
  });
  fixture.seed("builders/dana/projects/side", {
    title: "Side project",
    privacy: "private",
    collaboratorIds: ["jacob"],
  });
  return fixture;
}

/** Owner seeds one move assigned to Noah so the collaborator has something to block. */
async function seedMove(db: ReturnType<typeof setup>["db"]) {
  await changeProjectModel(
    "jacob",
    project,
    0,
    [
      {
        kind: "setGoal",
        goal: {
          id: "g-ship",
          title: "Ship",
          unit: "releases",
          target: 1,
          targetDate: null,
        },
      },
      {
        kind: "proposeMove",
        move: { id: "m-email", text: "Email the list", goalIds: ["g-ship"] },
      },
      { kind: "assignMove", moveId: "m-email", assigneeId: "noah" },
    ],
    db,
    now,
  );
}

describe("Project model gate", () => {
  beforeEach(() => {
    process.env["PROJECT_MODEL_BUILDER_IDS"] = "jacob";
  });
  afterEach(() => {
    if (previousList === undefined) {
      delete process.env["PROJECT_MODEL_BUILDER_IDS"];
    } else {
      process.env["PROJECT_MODEL_BUILDER_IDS"] = previousList;
    }
  });

  it("lets a collaborator outside the allowlist read and block their move once an owner enrolled the Project", async () => {
    const { db } = setup();
    await seedMove(db);

    const read = await readProjectModel("noah", project, db);
    expect(read.context.access).toBe("read");
    expect(read.model.moves.map((move) => move.id)).toEqual(["m-email"]);

    const changed = await changeProjectModel(
      "noah",
      project,
      read.model.revision,
      [
        {
          kind: "setMoveBlocked",
          moveId: "m-email",
          blockedOn: "Need the list export",
          waitingOn: { builderId: "jacob" },
        },
      ],
      db,
      now,
    );
    expect(changed.model.moves[0]).toMatchObject({
      blockedOn: "Need the list export",
    });
  });

  it("keeps collaborator role rules on an enrolled Project", async () => {
    const { db } = setup();
    await seedMove(db);
    const { model } = await readProjectModel("noah", project, db);
    await expect(
      changeProjectModel(
        "noah",
        project,
        model.revision,
        [{ kind: "assignMove", moveId: "m-email", assigneeId: "noah" }],
        db,
        now,
      ),
    ).rejects.toBeInstanceOf(BuildInvalid);
  });

  it("lets a co-owner outside the allowlist edit an enrolled Project", async () => {
    const { db } = setup();
    await seedMove(db);
    const { model, context } = await readProjectModel("marshall", project, db);
    expect(context.access).toBe("edit");
    const changed = await changeProjectModel(
      "marshall",
      project,
      model.revision,
      [{ kind: "assignMove", moveId: "m-email", assigneeId: "marshall" }],
      db,
      now,
    );
    expect(changed.model.moves[0]?.assigneeId).toBe("marshall");
  });

  it("enrolls through a co-owner on the allowlist", async () => {
    process.env["PROJECT_MODEL_BUILDER_IDS"] = "marshall";
    const { db } = setup();
    await expect(readProjectModel("noah", project, db)).resolves.toMatchObject({
      context: { access: "read" },
    });
  });

  it("denies a non-member even when they are on the allowlist", async () => {
    process.env["PROJECT_MODEL_BUILDER_IDS"] = "jacob,stranger";
    const { db } = setup();
    await expect(
      readProjectModel("stranger", project, db),
    ).rejects.toBeInstanceOf(BuildForbidden);
  });

  it("denies a Project no owner enrolled, even to an allowlisted collaborator", async () => {
    const { db } = setup();
    const reference = { ownerId: "dana", projectId: "side" };
    await expect(readProjectModel("jacob", reference, db)).rejects.toThrow(
      /not enabled for this Project/u,
    );
    await expect(readProjectModel("dana", reference, db)).rejects.toThrow(
      /not enabled for this Project/u,
    );
  });

  it("matches github entries in one batched read", async () => {
    process.env["PROJECT_MODEL_BUILDER_IDS"] = "jacob,github:NoahOwsh";
    const fixture = setup();
    fixture.seed("builders/noah", { name: "Noah", githubUsername: "noahowsh" });
    const enabled = await projectModelEnabledBuilders(
      ["jacob", "noah", "stranger", "noah"],
      fixture.db,
    );
    expect([...enabled].sort()).toEqual(["jacob", "noah"]);
    await expect(
      projectModelEnabledForProject(["dana"], fixture.db),
    ).resolves.toBe(false);
  });
});
