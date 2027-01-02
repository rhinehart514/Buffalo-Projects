import { describe, expect, it } from "vitest";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import {
  changeBrief,
  createProject,
  personGrant,
  updateProject,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

// Two windows open on one project: what the second saves never replaces
// something it wasn't shown.

const at = (minute: number) => new Date(Date.UTC(2027, 0, 1, 12, minute));
const ana = personGrant("ana");

async function shop() {
  const { db, values } = createFirestoreFixture();
  const { id } = await createProject(
    db,
    ana,
    { name: "Hot sauce", line: "Sauce", status: "active" },
    at(0),
  );
  return {
    db,
    id,
    stored: () => values.get(`${RECORD_COLLECTIONS.projects}/${id}`),
  };
}

describe("a change says what its writer saw", () => {
  it.each([
    ["name", "Hot sauce", "Buffalo heat", "Plant sauce"],
    ["line", "Sauce", "Made in a shared kitchen", "Sold at the market"],
    ["status", "active", "archived", "paused"],
  ] as const)(
    "refuses a %s changed since, and keeps what stands",
    async (field, seen, first, second) => {
      const { db, id, stored } = await shop();
      const change = (value: string) =>
        updateProject(
          db,
          ana,
          id,
          { seen: { [field]: seen }, [field]: value },
          at(1),
        );
      await change(first);
      await expect(change(second)).rejects.toMatchObject({ code: "conflict" });
      expect(stored()?.[field]).toBe(first);
    },
  );

  it("isn't refused for a change to something else, or to what it already is", async () => {
    const { db, id, stored } = await shop();
    await updateProject(
      db,
      ana,
      id,
      { seen: { line: "Sauce" }, line: "Hotter" },
      at(1),
    );
    const rename = () =>
      updateProject(
        db,
        ana,
        id,
        { seen: { name: "Hot sauce" }, name: "Buffalo heat" },
        at(2),
      );
    await rename();
    await rename();
    expect(stored()).toMatchObject({ name: "Buffalo heat", line: "Hotter" });
  });

  it("refuses the owners' notes changed since they were read", async () => {
    const { db, id, stored } = await shop();
    const write = (text: string, expectedVersion: number, lineId?: string) =>
      changeBrief(
        db,
        ana,
        id,
        {
          op: "write",
          section: "problem",
          text,
          expectedVersion,
          ...(lineId && { lineId }),
        },
        at(1),
      );
    const { brief } = await write("Sauce is boring", 1);
    const line = brief.lines[0]!.id;
    await write("Sauce is bland", brief.version, line);
    // Editing it or taking it out from a page read before that.
    await expect(write("Sauce is mild", brief.version, line)).rejects.toThrow(
      "The notes changed since you read them",
    );
    await expect(write("", brief.version, line)).rejects.toMatchObject({
      code: "conflict",
    });
    expect(stored()?.["brief"]).toMatchObject({
      version: 3,
      lines: [{ text: "Sauce is bland" }],
    });
  });
});
