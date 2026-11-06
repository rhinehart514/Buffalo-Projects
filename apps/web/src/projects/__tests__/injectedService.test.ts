import { describe, expect, it } from "vitest";

import { createProjectService } from "@/projects/service";
import { createFirestoreFixture } from "@/test/firestoreFixture";

describe("injected Project persistence", () => {
  it("keeps Project deletion owner-only and isolated to its database", async () => {
    const first = createFirestoreFixture();
    const second = createFirestoreFixture();
    const path = "builders/owner/projects/project";
    for (const fixture of [first, second]) {
      fixture.seed("builders/owner", { status: "active" });
      fixture.seed("builders/co-owner", { status: "active" });
      fixture.seed(path, { coOwnerIds: ["co-owner"] });
    }
    const projects = createProjectService({
      database: first.db,
      readProject: async () => null,
    });
    await expect(
      projects.deleteProject("owner", "project", "co-owner"),
    ).rejects.toThrow("Only the storage owner");
    await expect(
      projects.deleteProject("owner", "project", "owner"),
    ).rejects.toThrow("Remove all co-owners");
    first.seed(path, { coOwnerIds: [] });
    await projects.deleteProject("owner", "project", "owner");
    expect(first.values.has(path)).toBe(false);
    expect(second.values.has(path)).toBe(true);
  });
});
