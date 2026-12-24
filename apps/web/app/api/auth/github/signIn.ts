import { z } from "zod";

import { handoffCookie, handoffCookieOptions } from "../handoff";

import {
  ensureProviderBuilder,
  providerAccountPorts,
  signInWithProvider,
  uidBoundTo,
  uidWithVerifiedEmail,
  type ProviderBinding,
  type ProviderRefusal,
} from "@/builders/providerSignIn";
import { readLegacyBuilderWebUrl } from "@/domain/builderUrlSafety";
import { oauthRequest } from "@/lib/http/oauthConnection";
import { oauthSiteUrl } from "@/lib/siteOrigin";
import { claimFromGitHub } from "@/projectRecord/read/claim";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/** The callback hands the custom token to /github-complete through this cookie. */
export const GITHUB_HANDOFF_COOKIE = handoffCookie("github");

export function githubHandoffCookieOptions(maxAge: number) {
  return handoffCookieOptions("github", maxAge);
}

/**
 * Under the OAuth app's registered callback (/api/github/callback), since
 * GitHub accepts any redirect below it and nothing else.
 */
export function githubRedirectUri(): string {
  return `${oauthSiteUrl()}/api/github/callback/signin`;
}

/** Why a GitHub sign-in stopped; each maps to `/signin?error=github_<reason>`. */
export class GitHubSignInRefused extends Error {
  constructor(readonly reason: ProviderRefusal | "profile_failed") {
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

/**
 * The GitHub door, after the code exchange: the account, its token, its
 * Builder, and what GitHub already shows about it.
 *
 * The account is the one already bound to this GitHub id, else the one whose
 * verified email is GitHub's verified primary, else a new one.
 */
export async function completeGitHubSignIn(
  identity: GitHubIdentity,
  address: string | undefined,
  now: Date,
): Promise<{ customToken: string }> {
  const ports = providerAccountPorts();
  const binding: ProviderBinding = { field: "githubId", id: identity.id };
  const refuse = (reason: ProviderRefusal) => new GitHubSignInRefused(reason);
  const { uid, customToken } = await signInWithProvider(
    {
      provider: "GitHub",
      binding,
      alsoStore: { githubLogin: identity.login },
      refuse,
      findAccount: async () =>
        (await uidBoundTo(ports.db, binding)) ??
        (identity.email
          ? uidWithVerifiedEmail(ports.auth, identity.email, refuse)
          : null),
      newUser: {
        // Admin createUser skips fields left undefined.
        email: identity.email ?? undefined,
        emailVerified: identity.email !== null,
        displayName: identity.name ?? identity.login,
        photoURL: identity.avatarUrl ?? undefined,
      },
    },
    ports,
  );
  const avatarUrl = readLegacyBuilderWebUrl(identity.avatarUrl ?? undefined);
  await ensureProviderBuilder(
    uid,
    {
      name: identity.name ?? identity.login,
      email: identity.email ?? "",
      bio: identity.bio ?? undefined,
      avatarUrl: avatarUrl || undefined,
      githubUsername: identity.login,
      socialLinks: { github: `https://github.com/${identity.login}` },
    },
    {
      handle: identity.login,
      base: identity.login.toLowerCase().slice(0, 25),
    },
    ports,
  );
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
  return { customToken };
}
