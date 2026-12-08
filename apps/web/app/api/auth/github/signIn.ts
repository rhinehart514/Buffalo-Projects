import { randomBytes } from "crypto";

import { z } from "zod";

import {
  BuilderIdentityError,
  createBuilderWithReservedHandle,
} from "@/builders/identity";
import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { readLegacyBuilderWebUrl } from "@/domain/builderUrlSafety";
import { oauthRequest } from "@/lib/http/oauthConnection";
import { claimFromGitHub } from "@/projectRecord/read/claim";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/** The callback hands the custom token to /github-complete through this cookie. */
export const GITHUB_HANDOFF_COOKIE = "github_firebase_handoff";

export function githubHandoffCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    maxAge,
    path: "/api/auth/github/complete",
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
  };
}

/** Why a GitHub sign-in stopped; each maps to `/signin?error=github_<reason>`. */
export class GitHubSignInRefused extends Error {
  constructor(
    readonly reason: "email_exists" | "unavailable" | "profile_failed",
  ) {
    super(`GitHub sign-in refused: ${reason}`);
    this.name = "GitHubSignInRefused";
  }
}

export interface GitHubIdentity {
  id: number;
  login: string;
  name: string | null;
  avatarUrl: string | null;
  bio: string | null;
  /** The primary address, only when GitHub says it is verified. */
  email: string | null;
}

const userSchema = z.object({
  id: z.number().int().positive(),
  login: z.string().min(1).max(39),
  name: z.string().nullish(),
  avatar_url: z.string().nullish(),
  bio: z.string().nullish(),
});

const emailsSchema = z.array(
  z.object({
    email: z.string(),
    primary: z.boolean().optional(),
    verified: z.boolean().optional(),
  }),
);

/** Read who signed in. The token is used only for these two reads. */
export async function readGitHubIdentity(
  accessToken: string,
): Promise<GitHubIdentity> {
  const headers = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${accessToken}`,
  };
  const [userResponse, emailsResponse] = await Promise.all([
    oauthRequest("https://api.github.com/user", { headers }),
    oauthRequest("https://api.github.com/user/emails", { headers }),
  ]);
  const user = userResponse.ok
    ? userSchema.safeParse(await userResponse.json())
    : null;
  if (!user?.success) {
    throw new GitHubSignInRefused("profile_failed");
  }
  // Without the email read the person can still sign in; they just can't be
  // matched to an account made with the same address.
  const emails = emailsResponse.ok
    ? emailsSchema.safeParse(await emailsResponse.json())
    : null;
  const primary = emails?.success
    ? emails.data.find((entry) => entry.primary && entry.verified)
    : undefined;
  return {
    id: user.data.id,
    login: user.data.login,
    name: user.data.name?.trim() || null,
    avatarUrl: user.data.avatar_url ?? null,
    bio: user.data.bio?.trim() || null,
    email: primary?.email.trim().toLowerCase() || null,
  };
}

/** Firebase Admin errors carry a string `code`; anything else has none. */
const firebaseErrorSchema = z.object({ code: z.string() });

async function uidForGitHubId(githubId: number): Promise<string | null> {
  const bound = await adminDb
    .collection("users")
    .where("githubId", "==", githubId)
    .limit(1)
    .get();
  return bound.docs[0]?.id ?? null;
}

/**
 * Find the account: the one already bound to this GitHub id, else the one
 * whose verified email is GitHub's verified primary, else a new one.
 */
async function findOrCreateUser(
  identity: GitHubIdentity,
): Promise<{ uid: string; created: boolean }> {
  const boundUid = await uidForGitHubId(identity.id);
  if (boundUid) {
    return { uid: boundUid, created: false };
  }
  if (identity.email) {
    try {
      const existing = await adminAuth.getUserByEmail(identity.email);
      // An unverified account with this address may have been made by someone
      // else to wait for the owner; binding into it would hand them the door.
      if (!existing.emailVerified) {
        throw new GitHubSignInRefused("email_exists");
      }
      return { uid: existing.uid, created: false };
    } catch (error) {
      if (
        firebaseErrorSchema.safeParse(error).data?.code !==
        "auth/user-not-found"
      ) {
        throw error;
      }
    }
  }
  const created = await adminAuth.createUser({
    // Admin createUser skips fields left undefined.
    email: identity.email ?? undefined,
    emailVerified: identity.email !== null,
    displayName: identity.name ?? identity.login,
    photoURL: identity.avatarUrl ?? undefined,
  });
  return { uid: created.uid, created: true };
}

/**
 * Bind the GitHub id and mint the custom token at one lifecycle check, so a
 * callback that races an account deletion or suspension hands off nothing.
 */
async function bindAndMintToken(
  uid: string,
  identity: GitHubIdentity,
  created: boolean,
): Promise<string> {
  const userRef = adminDb.collection("users").doc(uid);
  const builderRef = adminDb.collection("builders").doc(uid);
  const deletionRef = adminDb.collection("accountDeletionOperations").doc(uid);
  return adminDb.runTransaction(async (transaction) => {
    const [bindingSnap, builderSnap, deletionSnap] = await Promise.all([
      transaction.get(userRef),
      transaction.get(builderRef),
      transaction.get(deletionRef),
    ]);
    const bound = z.number().optional().safeParse(bindingSnap.get("githubId"));
    if (
      !bound.success ||
      (bound.data !== undefined && bound.data !== identity.id)
    ) {
      // This account already signs in with a different GitHub account.
      throw new GitHubSignInRefused(created ? "unavailable" : "email_exists");
    }
    if (
      deletionSnap.exists ||
      (builderSnap.exists && isBuilderAccountDisabled(builderSnap.data() ?? {}))
    ) {
      throw new GitHubSignInRefused("unavailable");
    }
    const authUser = await adminAuth.getUser(uid);
    if (authUser.disabled) {
      throw new GitHubSignInRefused("unavailable");
    }
    const customToken = await adminAuth.createCustomToken(uid);
    transaction.set(
      userRef,
      { githubId: identity.id, githubLogin: identity.login },
      { merge: true },
    );
    return customToken;
  });
}

function handleCandidates(login: string): string[] {
  const base = login.toLowerCase().slice(0, 25);
  return [
    login,
    ...Array.from(
      { length: 4 },
      () => `${base}-${randomBytes(2).toString("hex")}`,
    ),
  ];
}

/** The Builder for this account: the one it has, or a public one from GitHub. */
async function ensureBuilder(
  uid: string,
  identity: GitHubIdentity,
): Promise<string> {
  const existing = await adminDb.collection("builders").doc(uid).get();
  const existingHandle = z.string().min(1).safeParse(existing.get("handle"));
  if (existing.exists && existingHandle.success) {
    return existingHandle.data;
  }
  const avatarUrl = readLegacyBuilderWebUrl(identity.avatarUrl ?? undefined);
  const builder = {
    name: identity.name ?? identity.login,
    email: identity.email ?? "",
    track: "builder",
    role: "builder",
    mode: "solo",
    tags: [],
    // adminDb ignores undefined properties, so absent fields are not written.
    bio: identity.bio ?? undefined,
    avatarUrl: avatarUrl || undefined,
    githubUsername: identity.login,
    socialLinks: { github: `https://github.com/${identity.login}` },
    // The page is public; every Project on it stays private until switched.
    privacy: "public",
    discovery: {
      enabled: false,
      allowedOrgTypes: ["recruiter", "accelerator"],
      searchableFields: {
        skills: true,
        school: true,
        location: true,
        graduationYear: true,
        metrics: false,
      },
    },
  };
  for (const handle of handleCandidates(identity.login)) {
    try {
      await createBuilderWithReservedHandle(uid, handle, builder);
      return (await adminDb.collection("builders").doc(uid).get()).get(
        "handle",
      ) as string;
    } catch (error) {
      const code = error instanceof BuilderIdentityError ? error.code : null;
      if (code !== "HANDLE_TAKEN" && code !== "HANDLE_INVALID") {
        throw error;
      }
    }
  }
  throw new Error("No free handle for this GitHub login");
}

/**
 * The GitHub door, after the code exchange: the account, its token, its
 * Builder, and what GitHub already shows about it. Returns where to land.
 */
export async function completeGitHubSignIn(
  identity: GitHubIdentity,
  address: string | undefined,
  now: Date,
): Promise<{ customToken: string; handle: string }> {
  const { uid, created } = await findOrCreateUser(identity);
  let customToken: string;
  try {
    customToken = await bindAndMintToken(uid, identity, created);
  } catch (error) {
    if (created) {
      try {
        await adminAuth.deleteUser(uid);
      } catch (cleanupError) {
        logger.error("Failed to remove unbound GitHub Auth user", {
          cleanupError,
        });
      }
    }
    throw error;
  }
  const handle = await ensureBuilder(uid, identity);
  // Reading GitHub fills the page; a slow or failed read never blocks the door.
  try {
    await claimFromGitHub(
      adminDb,
      { uid, login: identity.login, address },
      now,
    );
  } catch (error) {
    logger.error("GitHub claim after sign-in failed", { uid, error });
  }
  return { customToken, handle };
}
