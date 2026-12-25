import { randomBytes } from "node:crypto";

import type { Auth, CreateRequest } from "firebase-admin/auth";
import type { DocumentData, Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  BuilderIdentityError,
  createBuilderWithReservedHandle,
} from "./identity";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { authUserNotFoundSchema } from "@/services/authErrors";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/*
 * Signing in with another company's account (Claude, GitHub, LinkedIn). Every
 * provider goes through `signInWithProvider`, so the checks that stop a
 * deleted, suspended, disabled or differently bound account live once.
 */

/** Firebase, passed in so the account rules run against a fixture in tests. */
export interface ProviderAccountPorts {
  db: Pick<Firestore, "collection" | "runTransaction">;
  auth: Pick<
    Auth,
    | "getUserByEmail"
    | "getUser"
    | "createUser"
    | "deleteUser"
    | "createCustomToken"
  >;
  createBuilder: typeof createBuilderWithReservedHandle;
}

export function providerAccountPorts(): ProviderAccountPorts {
  return {
    db: adminDb,
    auth: adminAuth,
    createBuilder: createBuilderWithReservedHandle,
  };
}

/**
 * Why the account can't be opened: it signs in another way already, or it is
 * being deleted, suspended or disabled.
 */
export type ProviderRefusal = "email_exists" | "unavailable";

/** The provider's id for a person, kept on `users/{uid}` under one field. */
export interface ProviderBinding {
  readonly field: "claudeSub" | "githubId" | "linkedinSub";
  readonly id: string | number;
}

export interface ProviderSignIn {
  /** What the provider is called in the logs. */
  readonly provider: string;
  readonly binding: ProviderBinding;
  /** More to keep beside the id on `users/{uid}`. */
  readonly alsoStore?: Readonly<Record<string, string>>;
  /**
   * The account this person may open, or null to make a new one. Which
   * accounts an address alone can open is each provider's own rule.
   */
  readonly findAccount: () => Promise<string | null>;
  readonly newUser: CreateRequest;
  readonly refuse: (reason: ProviderRefusal) => Error;
  /**
   * True when an account found must already hold this id and a Builder, and
   * signing in never adds either.
   */
  readonly onlyBoundAccounts?: boolean;
  /**
   * Work for an account that passed the lifecycle checks, before its token is
   * made; it runs again when the transaction retries. Given the stored
   * Builder, or null, it returns what to change on it, or null.
   */
  readonly beforeToken?: (
    uid: string,
    builder: DocumentData | null,
  ) => Promise<Readonly<Record<string, string>> | null>;
}

export async function uidBoundTo(
  db: ProviderAccountPorts["db"],
  { field, id }: ProviderBinding,
): Promise<string | null> {
  const bound = await db
    .collection("users")
    .where(field, "==", id)
    .limit(1)
    .get();
  return bound.docs[0]?.id ?? null;
}

export async function userWithEmail(
  auth: Pick<Auth, "getUserByEmail">,
  email: string,
) {
  try {
    return await auth.getUserByEmail(email);
  } catch (error) {
    if (authUserNotFoundSchema.safeParse(error).success) {
      return null;
    }
    throw error;
  }
}

/**
 * The account whose own verified address is this one. An unverified account
 * may have been made by someone else to wait for the owner; binding into it
 * would hand them the door.
 */
export async function uidWithVerifiedEmail(
  auth: Pick<Auth, "getUserByEmail">,
  email: string,
  refuse: ProviderSignIn["refuse"],
): Promise<string | null> {
  const existing = await userWithEmail(auth, email);
  if (existing && !existing.emailVerified) {
    throw refuse("email_exists");
  }
  return existing?.uid ?? null;
}

/**
 * Bind the provider id and mint the custom token at one lifecycle check, so a
 * callback that races an account deletion or suspension hands off nothing.
 */
async function bindAndMintToken(
  ports: ProviderAccountPorts,
  signIn: ProviderSignIn,
  uid: string,
  created: boolean,
): Promise<string> {
  const { binding, refuse } = signIn;
  const userRef = ports.db.collection("users").doc(uid);
  const builderRef = ports.db.collection("builders").doc(uid);
  const deletionRef = ports.db.collection("accountDeletionOperations").doc(uid);
  const mustBeBound = signIn.onlyBoundAccounts === true && !created;
  return ports.db.runTransaction(async (transaction) => {
    const [user, builder, deletion] = await Promise.all([
      transaction.get(userRef),
      transaction.get(builderRef),
      transaction.get(deletionRef),
    ]);
    const stored: unknown = user.data()?.[binding.field];
    if (stored === undefined ? mustBeBound : stored !== binding.id) {
      // This account signs in with a different account at the provider.
      throw refuse(created ? "unavailable" : "email_exists");
    }
    if (
      deletion.exists ||
      (builder.exists
        ? isBuilderAccountDisabled(builder.data() ?? {})
        : mustBeBound)
    ) {
      throw refuse("unavailable");
    }
    // Auth isn't part of the transaction. When a deletion marks the Builder
    // during these calls, Firestore retries and the checks above see it.
    const patch = await signIn.beforeToken?.(uid, builder.data() ?? null);
    if ((await ports.auth.getUser(uid)).disabled) {
      throw refuse("unavailable");
    }
    const customToken = await ports.auth.createCustomToken(uid);
    transaction.set(
      userRef,
      { [binding.field]: binding.id, ...signIn.alsoStore },
      { merge: true },
    );
    if (builder.exists && patch) {
      transaction.update(builderRef, patch);
    }
    return customToken;
  });
}

/**
 * After the provider said who this is: their account, found or made, and the
 * token that signs them in. An account made here and then refused is removed.
 */
export async function signInWithProvider(
  signIn: ProviderSignIn,
  ports: ProviderAccountPorts = providerAccountPorts(),
): Promise<{ uid: string; customToken: string }> {
  const found = await signIn.findAccount();
  const uid = found ?? (await ports.auth.createUser(signIn.newUser)).uid;
  const created = found === null;
  try {
    const customToken = await bindAndMintToken(ports, signIn, uid, created);
    return { uid, customToken };
  } catch (error) {
    if (created) {
      try {
        await ports.auth.deleteUser(uid);
      } catch (cleanupError) {
        logger.error(`Failed to remove unbound ${signIn.provider} Auth user`, {
          cleanupError,
        });
      }
    }
    throw error;
  }
}

/** What a provider says about someone, for the Builder made on their first sign-in. */
export interface ProviderBuilder {
  readonly name: string;
  readonly email: string;
  readonly bio?: string | undefined;
  readonly avatarUrl?: string | undefined;
  readonly githubUsername?: string;
  readonly socialLinks?: { readonly github: string };
}

/**
 * The account's Builder, made private if it has none. `handle` is tried
 * first, then `base` with a short suffix while it is taken.
 */
export async function ensureProviderBuilder(
  uid: string,
  said: ProviderBuilder,
  { handle, base }: { readonly handle: string; readonly base: string },
  ports: ProviderAccountPorts = providerAccountPorts(),
): Promise<void> {
  const existing = await ports.db.collection("builders").doc(uid).get();
  const handled = z.string().min(1).safeParse(existing.data()?.["handle"]);
  if (existing.exists && handled.success) {
    return;
  }
  const builder = {
    // Fields left undefined are not written.
    ...said,
    track: "builder",
    role: "builder",
    mode: "solo",
    tags: [],
    // A Builder is a private account (12/8): nothing about them is public.
    privacy: "private",
  };
  const suffixed = Array.from(
    { length: 4 },
    () => `${base}-${randomBytes(2).toString("hex")}`,
  );
  for (const candidate of [handle, ...suffixed]) {
    try {
      await ports.createBuilder(uid, candidate, builder);
      return;
    } catch (error) {
      const code = error instanceof BuilderIdentityError ? error.code : null;
      if (code !== "HANDLE_TAKEN" && code !== "HANDLE_INVALID") {
        throw error;
      }
    }
  }
  throw new Error("No free handle for this sign-in");
}
