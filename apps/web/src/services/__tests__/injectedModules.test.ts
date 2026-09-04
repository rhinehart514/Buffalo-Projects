import { describe, expect, it } from "vitest";

import { createProjectService } from "@/services/projectService";
import { createVouchService } from "@/services/vouchService";
import { createWorkEntryService } from "@/services/workEntryService";
import { createFirestoreFixture } from "@/test/firestoreFixture";

describe("injected persistence modules", () => {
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

  it("rechecks Builder status before deleting work and uses injected Project authority", async () => {
    const fixture = createFirestoreFixture();
    const path = "builders/owner/workEntries/entry";
    fixture.seed("builders/owner", { status: "suspended" });
    fixture.seed(path, { title: "Private work" });
    const work = createWorkEntryService({
      database: fixture.db,
      resolveEditableProject: async () => null,
      resolveReadableProject: async () => null,
    });
    await expect(work.deleteWorkEntry("owner", "entry")).rejects.toThrow(
      "account is disabled",
    );
    expect(fixture.values.has(path)).toBe(true);
    fixture.seed("builders/owner", { status: "active" });
    await expect(
      work.updateWorkEntry("owner", "entry", { projectId: "private-project" }),
    ).rejects.toThrow("Project not found");
    await work.deleteWorkEntry("owner", "entry");
    expect(fixture.values.has(path)).toBe(false);
  });

  it("uses the same injected Vouch database for token reads and moderation", async () => {
    const fixture = createFirestoreFixture();
    const vouch = { id: "vouch", builderId: "owner", token: "token" };
    fixture.seed("vouchTokens/token", {
      token: "token",
      vouchId: "vouch",
      builderId: "owner",
      expiresAt: new Date("2099-01-01"),
    });
    fixture.seed("vouches/vouch", { visible: true });
    const vouches = createVouchService({}, fixture.db);
    expect(await vouches.getVouchTokenState("token", vouch)).toEqual({
      state: "active",
    });
    expect(
      await vouches.getVouchTokenState("token", {
        ...vouch,
        builderId: "stranger",
      }),
    ).toEqual({ state: "missing" });
    expect(
      await vouches.setVouchVisibility({
        id: "vouch",
        visible: false,
        moderatorId: "admin",
      }),
    ).toBe(true);
    expect(fixture.values.get("vouches/vouch")?.visible).toBe(false);
    expect(
      await createVouchService(
        {},
        createFirestoreFixture().db,
      ).getVouchTokenState("token", vouch),
    ).toEqual({ state: "missing" });
  });
});
