import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { readFile } from "node:fs/promises";
import {
  deleteObject,
  getBytes,
  listAll,
  ref,
  uploadBytes,
} from "firebase/storage";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

let testEnv: RulesTestEnvironment;

const RETIRED_STORAGE_PATHS = [
  "covers/owner/workspace-1/cover.png",
  "evidence/owner/workspace-1/spec.pdf",
  "documents/workspace-1/spec.pdf",
  "class_materials/class-1/lesson.pdf",
  "submissions/class-1/assignment-1/student-1/work.pdf",
  "public_assets/asset-1.png",
  "temp_uploads/owner/upload.bin",
  // Dated photos (12/25): read only through /api/projects/:id/photos.
  "record-photos/owner/project-1/photo-1.webp",
  "system/export-1.json",
] as const;

describe("Storage product boundary", () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: "demo-buffalo-rules",
      storage: {
        rules: await readFile("../../storage.rules", "utf8"),
      },
    });
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearStorage();
  });

  it("keeps current profile image uploads scoped to their builder", async () => {
    const ownerStorage = testEnv.authenticatedContext("owner").storage();
    const otherStorage = testEnv.authenticatedContext("other").storage();
    const anonymousStorage = testEnv.unauthenticatedContext().storage();
    const path = "profile_images/owner/avatar.png";

    await expect(
      assertSucceeds(
        uploadBytes(ref(ownerStorage, path), bytes(), {
          contentType: "image/png",
        }),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertSucceeds(getBytes(ref(ownerStorage, path))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(getBytes(ref(otherStorage, path))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(getBytes(ref(anonymousStorage, path))),
    ).resolves.toBeDefined();
    await expect(
      assertSucceeds(listAll(ref(ownerStorage, "profile_images/owner"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(listAll(ref(otherStorage, "profile_images/owner"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(listAll(ref(anonymousStorage, "profile_images/owner"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        uploadBytes(ref(otherStorage, path), bytes(), {
          contentType: "image/png",
        }),
      ),
    ).resolves.toBeDefined();
  });

  it("keeps current Project image intake private to its builder", async () => {
    const ownerStorage = testEnv.authenticatedContext("owner").storage();
    const otherStorage = testEnv.authenticatedContext("other").storage();
    const anonymousStorage = testEnv.unauthenticatedContext().storage();
    const path = "project-images/owner/pending-123/image.webp";

    await expect(
      assertSucceeds(
        uploadBytes(ref(ownerStorage, path), bytes(), {
          contentType: "image/webp",
        }),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertSucceeds(getBytes(ref(ownerStorage, path))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(getBytes(ref(otherStorage, path))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(getBytes(ref(anonymousStorage, path))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        uploadBytes(
          ref(otherStorage, "project-images/owner/pending-123/other.webp"),
          bytes(),
          { contentType: "image/webp" },
        ),
      ),
    ).resolves.toBeDefined();
  });

  it("keeps retained files from retired products tombstoned", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      for (const path of RETIRED_STORAGE_PATHS) {
        await uploadBytes(ref(context.storage(), path), bytes(), {
          contentType: "application/octet-stream",
        });
      }
    });

    const ownerStorage = testEnv.authenticatedContext("owner").storage();
    for (const path of RETIRED_STORAGE_PATHS) {
      await assertFails(getBytes(ref(ownerStorage, path)));
      await assertFails(deleteObject(ref(ownerStorage, path)));
      await assertFails(
        uploadBytes(ref(ownerStorage, path), bytes(), {
          contentType: "application/octet-stream",
        }),
      );
    }
  });

  it("denies unknown storage products by default", async () => {
    const ownerStorage = testEnv.authenticatedContext("owner").storage();
    await assertFails(
      uploadBytes(ref(ownerStorage, "future-product/file.bin"), bytes(), {
        contentType: "application/octet-stream",
      }),
    );
  });
});

function bytes() {
  return Buffer.from([1, 2, 3]);
}
