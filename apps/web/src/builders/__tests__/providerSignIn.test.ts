import type { Auth, UserRecord } from "firebase-admin/auth";
import { beforeEach, describe, expect, it } from "vitest";

import {
  signInWithProvider,
  uidBoundTo,
  uidWithVerifiedEmail,
  type ProviderAccountPorts,
  type ProviderRefusal,
  type ProviderSignIn,
} from "../providerSignIn";

import { createFirestoreFixture } from "@/test/firestoreFixture";

interface FakeUser {
  uid: string;
  email?: string;
  emailVerified: boolean;
  disabled: boolean;
}

function harness() {
  const { db } = createFirestoreFixture();
  const users = new Map<string, FakeUser>();
  const minted: string[] = [];
  const record = (user: FakeUser) =>
    Object.assign(Object.create(null) as UserRecord, user);
  const found = (user: FakeUser | undefined) => {
    if (!user) {
      throw Object.assign(new Error("not found"), {
        code: "auth/user-not-found",
      });
    }
    return record(user);
  };
  const ports: ProviderAccountPorts = {
    db,
    auth: {
      getUserByEmail: async (email: string) =>
        found([...users.values()].find((user) => user.email === email)),
      getUser: async (uid: string) => found(users.get(uid)),
      createUser: async (input: Parameters<Auth["createUser"]>[0]) => {
        const user: FakeUser = {
          uid: "made",
          email: input.email ?? "",
          emailVerified: input.emailVerified === true,
          disabled: false,
        };
        users.set(user.uid, user);
        return record(user);
      },
      deleteUser: async (uid: string) => {
        users.delete(uid);
      },
      createCustomToken: async (uid: string) => {
        minted.push(uid);
        return `token-for-${uid}`;
      },
    },
    createBuilder: async () => undefined,
  };
  return { db, users, minted, ports };
}

const refuse = (reason: ProviderRefusal) => new Error(reason);
const binding = { field: "githubId", id: 7 } as const;

let test: ReturnType<typeof harness>;

function signIn(over: Partial<ProviderSignIn> = {}) {
  return signInWithProvider(
    {
      provider: "GitHub",
      binding,
      findAccount: async () =>
        (await uidBoundTo(test.ports.db, binding)) ??
        uidWithVerifiedEmail(test.ports.auth, "ada@example.com", refuse),
      newUser: { email: "ada@example.com", emailVerified: true },
      refuse,
      ...over,
    },
    test.ports,
  );
}

async function boundAccount(uid = "ada") {
  test.users.set(uid, { uid, emailVerified: true, disabled: false });
  await test.db.collection("users").doc(uid).set({ githubId: 7 });
  await test.db.collection("builders").doc(uid).set({ handle: uid });
}

beforeEach(() => {
  test = harness();
});

describe("signInWithProvider", () => {
  it("opens the account already bound to the provider's id", async () => {
    await boundAccount();
    await expect(signIn()).resolves.toEqual({
      uid: "ada",
      customToken: "token-for-ada",
    });
  });

  it("makes no token once account deletion has begun", async () => {
    await boundAccount();
    await test.db
      .collection("accountDeletionOperations")
      .doc("ada")
      .set({ uid: "ada" });
    await expect(signIn()).rejects.toThrow("unavailable");
    expect(test.minted).toEqual([]);
  });

  it.each(["deleting", "deleted", "suspended", "disabled"])(
    "makes no token for a %s Builder",
    async (status) => {
      await boundAccount();
      await test.db
        .collection("builders")
        .doc("ada")
        .set({ handle: "ada", status });
      await expect(signIn()).rejects.toThrow("unavailable");
      expect(test.minted).toEqual([]);
    },
  );

  it("makes no token for a disabled Firebase Auth user", async () => {
    await boundAccount();
    test.users.set("ada", { uid: "ada", emailVerified: true, disabled: true });
    await expect(signIn()).rejects.toThrow("unavailable");
    expect(test.minted).toEqual([]);
  });

  it("refuses an account whose binding changed after it was found", async () => {
    await boundAccount();
    const findAccount = async () => {
      await test.db.collection("users").doc("ada").set({ githubId: 8 });
      return "ada";
    };
    await expect(signIn({ findAccount })).rejects.toThrow("email_exists");
    expect(test.minted).toEqual([]);
    expect((await test.db.collection("users").doc("ada").get()).data()).toEqual(
      { githubId: 8 },
    );
  });

  it("removes the account it made when that account is refused", async () => {
    await test.db
      .collection("accountDeletionOperations")
      .doc("made")
      .set({ uid: "made" });
    await expect(signIn()).rejects.toThrow("unavailable");
    expect(test.users.size).toBe(0);
  });

  it("never removes an account it only found", async () => {
    await boundAccount();
    await test.db
      .collection("builders")
      .doc("ada")
      .set({ handle: "ada", status: "suspended" });
    await expect(signIn()).rejects.toThrow("unavailable");
    expect(test.users.has("ada")).toBe(true);
  });

  describe("when only bound accounts may be opened", () => {
    const findAccount = async () => "ada";

    it("refuses a found account that lost its binding", async () => {
      await boundAccount();
      await test.db.collection("users").doc("ada").set({});
      await expect(
        signIn({ findAccount, onlyBoundAccounts: true }),
      ).rejects.toThrow("email_exists");
    });

    it("refuses a found account with no Builder", async () => {
      await boundAccount();
      await test.db.collection("builders").doc("ada").delete();
      await expect(
        signIn({ findAccount, onlyBoundAccounts: true }),
      ).rejects.toThrow("unavailable");
      expect(test.minted).toEqual([]);
    });

    it("still binds a new account", async () => {
      await expect(signIn({ onlyBoundAccounts: true })).resolves.toMatchObject({
        uid: "made",
      });
      expect(
        (await test.db.collection("users").doc("made").get()).data(),
      ).toEqual({ githubId: 7 });
    });
  });
});
