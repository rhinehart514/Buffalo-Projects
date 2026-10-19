import { describe, expect, it } from "vitest";

import { getMemberProjects } from "./repository";

import { createFirestoreFixture } from "@/test/firestoreFixture";

function stored(
  title: string,
  extra: {
    readonly coOwnerIds?: readonly string[];
    readonly collaboratorIds?: readonly string[];
    readonly lastActiveAt?: Date;
  } = {},
) {
  return {
    title,
    description: "",
    privacy: "private",
    order: 0,
    createdAt: new Date("2026-10-01T00:00:00Z"),
    lastActiveAt: new Date("2026-10-10T00:00:00Z"),
    ...extra,
  };
}

describe("getMemberProjects", () => {
  it("adds Projects the builder collaborates on after owned and co-owned ones", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("builders/noah/projects/own", stored("Own"));
    fixture.seed(
      "builders/jacob/projects/co",
      stored("Co-owned", { coOwnerIds: ["noah"] }),
    );
    fixture.seed(
      "builders/jacob/projects/older",
      stored("Older collaboration", { collaboratorIds: ["noah"] }),
    );
    fixture.seed(
      "builders/marshall/projects/newer",
      stored("Newer collaboration", {
        collaboratorIds: ["noah"],
        lastActiveAt: new Date("2026-10-18T00:00:00Z"),
      }),
    );
    fixture.seed("builders/jacob/projects/other", stored("Not a member"));

    const projects = await getMemberProjects("noah", fixture.db);

    expect(projects.map((project) => [project.id, project.builderId])).toEqual([
      ["own", "noah"],
      ["co", "jacob"],
      ["newer", "marshall"],
      ["older", "jacob"],
    ]);
  });

  it("lists a Project once when the builder is both co-owner and collaborator", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed(
      "builders/jacob/projects/both",
      stored("Both", { coOwnerIds: ["noah"], collaboratorIds: ["noah"] }),
    );

    const projects = await getMemberProjects("noah", fixture.db);

    expect(projects.map((project) => project.id)).toEqual(["both"]);
  });
});
