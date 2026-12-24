// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";

import { keepProjectDoor } from "./keepProjectDoor";

import * as addedStore from "@/projectRecord/addedStore";
import * as store from "@/projectRecord/store";
import * as week from "@/week/service";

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
    keepProjectDoor.finish(
      { said: "A kiln you can rent", picks: ["/jobs/gone", "/funding/reach"] },
      { uid: "ana", email: "ana@example.com" },
    ),
  ).resolves.toEqual({ said: "Kept. Only you see it." });
  expect(add.mock.calls.map((call) => [call[2], call[3]])).toEqual([
    [made.id, "/jobs/gone"],
    [made.id, "/funding/reach"],
  ]);
});

it("saves what they want from Buffalo only for the opener, and never over what the account holds", async () => {
  const { db } = createFirestoreFixture();
  const made = await store.createProject(
    db,
    store.personGrant("ana"),
    { name: "Kiln", line: "", status: "active", clientId: "kiln" },
    new Date("2026-12-21T17:00:00Z"),
  );
  vi.spyOn(store, "createProject").mockResolvedValue(made);
  const read = vi.spyOn(week, "readWants").mockResolvedValue([]);
  const write = vi
    .spyOn(week, "mutateWeek")
    .mockResolvedValue({ status: 200, body: { ok: true } });
  const door = { uid: "ana", email: "ana@example.com" };
  await keepProjectDoor.finish(
    { said: "A kiln you can rent", wants: ["funding"] },
    door,
  );
  expect(read.mock.calls[0]?.[1]).toBe("ana");
  expect(write.mock.calls.map((call) => [call[1], call[2]])).toEqual([
    ["ana", { action: "wants", wants: ["funding"] }],
  ]);
  read.mockResolvedValue(["jobs"]);
  await keepProjectDoor.finish(
    { said: "A kiln you can rent", wants: ["funding"] },
    door,
  );
  expect(write).toHaveBeenCalledTimes(1);
});
