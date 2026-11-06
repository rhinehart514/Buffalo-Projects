import { describe, expect, it } from "vitest";

import { createWorkEntryService } from "@/projects/workEntries";
import { createFirestoreFixture } from "@/test/firestoreFixture";

describe("injected WorkEntry persistence", () => {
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
});
