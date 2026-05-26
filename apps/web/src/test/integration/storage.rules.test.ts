import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  initializeTestEnvironment,
  type RulesTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import { readFile } from "node:fs/promises";
import { ref, uploadBytes } from "firebase/storage";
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
});

function bytes() {
  return Buffer.from([1, 2, 3]);
}
