// @vitest-environment node
import type { Firestore } from "firebase-admin/firestore";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PHOTOS_MAX } from "./photo";
import { photoBucket } from "./photoFiles";
import * as store from "./photoStore";
import { readBrief } from "./store";
import { createProject, deleteProject, personGrant, projectRef } from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

/** The bucket, by path: what is there after each move is the point. */
const files = new Map<string, Buffer>();
const opened = vi.spyOn(photoBucket, "file").mockImplementation((path) => ({
  save: async (bytes) => void files.set(path, bytes),
  exists: async () => [files.has(path)],
  download: async () => [files.get(path) ?? Buffer.alloc(0)],
  delete: async () => void files.delete(path),
}));

const { addPhoto, deletePhoto, readPhotoFile, readPhotos } = store;
const NOW = new Date("2026-12-21T17:00:00Z");
const ana = personGrant("ana");
const bo = personGrant("bo");
let file: Buffer;

beforeEach(async () => {
  file = await sharp({
    create: {
      width: 8,
      height: 6,
      channels: 3,
      background: { r: 255, g: 255, b: 255 },
    },
  })
    .jpeg()
    .toBuffer();
});
afterEach(() => {
  files.clear();
  opened.mockClear();
});

async function project() {
  const fixture = createFirestoreFixture();
  const { id } = await createProject(
    fixture.db,
    ana,
    { name: "Stall", line: "", status: "active", clientId: "stall" },
    NOW,
  );
  const put = (members: Record<string, string>) =>
    projectRef(fixture.db, id).update({
      members,
      memberIds: Object.keys(members),
    });
  return { ...fixture, id, put };
}

const add = (
  db: Firestore,
  grant: typeof ana,
  id: string,
  over: { day?: string; words?: string } = {},
) =>
  addPhoto(db, grant, id, { file, day: "2026-12-20", words: "", ...over }, NOW);

describe("a project's dated photos", () => {
  it("keeps the day, one line of words and whose it is, newest day first", async () => {
    const { db, id, put } = await project();
    await put({ ana: "owner", bo: "contributor", cy: "viewer" });
    await add(db, ana, id, { day: "2026-12-01", words: "  First\n batch " });
    await add(db, bo, id);
    const read = await readPhotos(db, personGrant("cy"), id);
    expect(read).toMatchObject([
      { day: "2026-12-20", words: null, addedBy: "bo" },
      { day: "2026-12-01", words: "First batch", addedBy: "ana" },
    ]);
    const [newest] = read;
    expect([...files.keys()]).toContain(
      `record-photos/bo/${id}/${newest?.id}.webp`,
    );
    const picture = await readPhotoFile(
      db,
      personGrant("cy"),
      id,
      newest?.id ?? "",
    );
    expect((await sharp(picture).metadata()).format).toBe("webp");
  });

  it("is closed to anyone off the project, whatever it shows, and a viewer only looks", async () => {
    const { db, id, put } = await project();
    const photo = await add(db, ana, id);
    await projectRef(db, id).update({ visibility: "public" });
    for (const act of [
      () => readPhotos(db, bo, id),
      () => readPhotoFile(db, bo, id, photo.id),
      () => deletePhoto(db, bo, id, photo.id),
      () => add(db, bo, id),
    ]) {
      await expect(act()).rejects.toThrow("unavailable");
    }
    await put({ ana: "owner", bo: "viewer" });
    await expect(add(db, bo, id)).rejects.toThrow("Viewers can only read");
    await expect(deletePhoto(db, bo, id, photo.id)).rejects.toThrow(
      "Only the person who added it",
    );
    expect(files.size).toBe(1);
  });

  it("never opens another project's photo through this one", async () => {
    const { db, id } = await project();
    const other = await createProject(
      db,
      bo,
      { name: "Shop", line: "", status: "active", clientId: "shop" },
      NOW,
    );
    const photo = await add(db, bo, other.id);
    for (const act of [readPhotoFile, deletePhoto]) {
      await expect(act(db, ana, id, photo.id)).rejects.toThrow("gone");
    }
    expect(files.size).toBe(1);
  });

  it("goes when its person or an owner deletes it, file and all", async () => {
    const { db, id, put } = await project();
    await put({ ana: "owner", bo: "contributor", cy: "contributor" });
    const [one, two, three] = [
      await add(db, bo, id),
      await add(db, bo, id),
      await add(db, ana, id),
    ];
    await deletePhoto(db, bo, id, one.id);
    await deletePhoto(db, ana, id, two.id);
    await expect(
      deletePhoto(db, personGrant("cy"), id, three.id),
    ).rejects.toMatchObject({ code: "forbidden" });
    expect((await readPhotos(db, ana, id)).map((each) => each.id)).toEqual([
      three.id,
    ]);
    expect(files.size).toBe(1);
  });

  it("refuses a day still to come, one that isn't a day, too many words and a file that isn't a picture", async () => {
    const { db, id } = await project();
    for (const over of [
      { day: "2026-12-22" },
      { day: "2026-02-30" },
      { day: "" },
      { words: "x".repeat(141) },
    ]) {
      await expect(add(db, ana, id, over)).rejects.toThrow();
    }
    file = Buffer.from("not a picture");
    await expect(add(db, ana, id)).rejects.toThrow("Use a JPEG");
    expect(files.size).toBe(0);
  });

  it("holds so many, and a refused one leaves no file", async () => {
    const { db, id, seed } = await project();
    for (let n = 0; n < PHOTOS_MAX; n += 1) {
      seed(`recordPhotos/p${n}`, { projectId: id, addedBy: "ana" });
    }
    await expect(add(db, ana, id)).rejects.toThrow("Delete one first");
    expect(files.size).toBe(0);
  });

  it("leaves nothing when its person is taken off while it uploads", async () => {
    const { db, id, put } = await project();
    await put({ ana: "owner", bo: "contributor" });
    const save = vi
      .spyOn(files, "set")
      .mockImplementationOnce((path, bytes) => {
        void put({ ana: "owner" });
        return Map.prototype.set.call(files, path, bytes) as typeof files;
      });
    await expect(add(db, bo, id)).rejects.toThrow("unavailable");
    save.mockRestore();
    expect(files.size).toBe(0);
    expect(await readPhotos(db, ana, id)).toEqual([]);
  });

  it("is never evidence: the project's Stage, events and days stay as they were", async () => {
    const { db, id } = await project();
    const before = await readBrief(db, ana, id, NOW);
    await add(db, ana, id, { words: "Opened the stall" });
    const after = await readBrief(db, ana, id, NOW);
    expect(after.state).toEqual(before.state);
    expect(after.recent).toEqual(before.recent);
    expect(after.sources).toEqual([]);
  });

  it("goes with the project, and a project without any never opens storage", async () => {
    const { db, id, values } = await project();
    const other = await createProject(
      db,
      ana,
      { name: "Shop", line: "", status: "active", clientId: "shop" },
      NOW,
    );
    await deleteProject(db, ana, other.id);
    expect(opened).not.toHaveBeenCalled();
    await add(db, ana, id);
    await deleteProject(db, ana, id);
    expect(files.size).toBe(0);
    expect(
      [...values.keys()].filter((path) => path.startsWith("recordPhotos/")),
    ).toEqual([]);
  });
});
