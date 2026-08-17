import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  initializeTestEnvironment,
  type RulesTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import { readFile } from "node:fs/promises";
import { deleteObject, getBytes, ref, uploadBytes } from "firebase/storage";
import { doc, setDoc } from "firebase/firestore";

let testEnv: RulesTestEnvironment;

describe("Storage launch privacy rules", () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: "demo-buffalo",
      firestore: { rules: await readFile("../../firestore.rules", "utf8") },
      storage: {
        rules: await readFile("../../storage.rules", "utf8"),
        host: "localhost",
        port: 9199,
      },
    });
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.clearStorage();
  });

  it("lets builders upload only their own profile images", async () => {
    const ownerStorage = testEnv.authenticatedContext("u1").storage();
    const otherStorage = testEnv.authenticatedContext("u2").storage();

    await expect(
      assertSucceeds(
        uploadBytes(
          ref(ownerStorage, "profile_images/u1/avatar.png"),
          bytes(),
          {
            contentType: "image/png",
          },
        ),
      ),
    ).resolves.toBeDefined();

    await expect(
      assertFails(
        uploadBytes(
          ref(otherStorage, "profile_images/u1/intruder.png"),
          bytes(),
          { contentType: "image/png" },
        ),
      ),
    ).resolves.toBeDefined();
  });

  it("keeps evidence uploads scoped to the owner path", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "workspaces/ws-1"), {
        ownerId: "owner",
        isPublic: false,
        collaborators: [],
      });
    });

    const ownerStorage = testEnv.authenticatedContext("owner").storage();
    const otherStorage = testEnv.authenticatedContext("other").storage();

    await expect(
      assertSucceeds(
        uploadBytes(
          ref(ownerStorage, "evidence/owner/ws-1/spec.pdf"),
          bytes(),
          {
            contentType: "application/pdf",
          },
        ),
      ),
    ).resolves.toBeDefined();

    await expect(
      assertFails(
        uploadBytes(
          ref(otherStorage, "evidence/owner/ws-1/spec.pdf"),
          bytes(),
          {
            contentType: "application/pdf",
          },
        ),
      ),
    ).resolves.toBeDefined();
  });

  it("exposes covers and project images only for public workspaces or authorized owners", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "workspaces/public-ws"), {
        ownerId: "owner",
        isPublic: true,
        collaborators: [],
      });
      await setDoc(doc(ctx.firestore(), "workspaces/private-ws"), {
        ownerId: "owner",
        isPublic: false,
        collaborators: [],
      });
    });

    const ownerStorage = testEnv.authenticatedContext("owner").storage();
    await uploadBytes(
      ref(ownerStorage, "covers/owner/public-ws/cover.png"),
      bytes(),
      { contentType: "image/png" },
    );
    await uploadBytes(
      ref(ownerStorage, "covers/owner/private-ws/cover.png"),
      bytes(),
      { contentType: "image/png" },
    );
    await uploadBytes(
      ref(ownerStorage, "project-images/owner/public-ws/image.png"),
      bytes(),
      { contentType: "image/png" },
    );
    await uploadBytes(
      ref(ownerStorage, "project-images/owner/private-ws/image.png"),
      bytes(),
      { contentType: "image/png" },
    );

    const anonStorage = testEnv.unauthenticatedContext().storage();
    const otherStorage = testEnv.authenticatedContext("other").storage();

    await expect(
      assertSucceeds(
        getBytes(ref(anonStorage, "covers/owner/public-ws/cover.png")),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        getBytes(ref(anonStorage, "covers/owner/private-ws/cover.png")),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertSucceeds(
        getBytes(ref(ownerStorage, "covers/owner/private-ws/cover.png")),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        getBytes(ref(otherStorage, "covers/owner/private-ws/cover.png")),
      ),
    ).resolves.toBeDefined();

    await expect(
      assertSucceeds(
        getBytes(ref(anonStorage, "project-images/owner/public-ws/image.png")),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        getBytes(ref(anonStorage, "project-images/owner/private-ws/image.png")),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertSucceeds(
        getBytes(
          ref(ownerStorage, "project-images/owner/private-ws/image.png"),
        ),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        getBytes(
          ref(otherStorage, "project-images/owner/private-ws/image.png"),
        ),
      ),
    ).resolves.toBeDefined();
  });

  it("keeps public assets read-only and rejects arbitrary overwrite or delete", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await uploadBytes(
        ref(ctx.storage(), "public_assets/asset-1.png"),
        bytes(),
        { contentType: "image/png" },
      );
    });

    const anonStorage = testEnv.unauthenticatedContext().storage();
    const ownerStorage = testEnv.authenticatedContext("owner").storage();
    const otherStorage = testEnv.authenticatedContext("other").storage();

    await expect(
      assertSucceeds(getBytes(ref(anonStorage, "public_assets/asset-1.png"))),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        uploadBytes(ref(ownerStorage, "public_assets/asset-1.png"), bytes(), {
          contentType: "image/png",
        }),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertFails(
        uploadBytes(ref(otherStorage, "public_assets/asset-2.png"), bytes(), {
          contentType: "image/png",
        }),
      ),
    ).resolves.toBeDefined();
    await expect(
      assertFails(deleteObject(ref(ownerStorage, "public_assets/asset-1.png"))),
    ).resolves.toBeDefined();
  });
});

function bytes() {
  return Buffer.from([1, 2, 3]);
}
