// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";

import * as addedStore from "./addedStore";
import { keepProjectDoor } from "./keep";
import * as store from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

afterEach(() => vi.restoreAllMocks());

it("opening the emailed link keeps the project with what was picked, one gone since or not", async () => {
  const { db } = createFirestoreFixture();
  const made = await store.createProject(
    db,
    store.personGrant("ana"),
    { name: "Kiln", line: "", status: "active", clientId: "kiln" },
    new Date("2026-12-21T17:00:00Z"),
  );
  vi.spyOn(store, "createProject").mockResolvedValue(made);
  const add = vi
    .spyOn(addedStore, "addToProject")
    .mockRejectedValueOnce(new Error("Not listed any more."))
    .mockResolvedValue(undefined);
  await expect(
    keepProjectDoor(
      { said: "A kiln you can rent", picks: ["/jobs/gone", "/funding/reach"] },
      { uid: "ana", email: "ana@example.com" },
    ),
  ).resolves.toEqual({ said: "Kept. Only you see it." });
  expect(add.mock.calls.map((call) => [call[2], call[3]])).toEqual([
    [made.id, "/jobs/gone"],
    [made.id, "/funding/reach"],
  ]);
});
