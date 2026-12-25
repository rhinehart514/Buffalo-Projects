import "server-only";

// Reads a private repository as the Buffalo Projects GitHub App, once someone
// who administers the repository has installed the app on it. The app asks
// GitHub for read-only access (Contents, Metadata, Deployments, and Issues and
// Pull requests where its owner allowed them), and a token is made for one
// repository and one read, then dropped: nothing a person holds is ever
// stored here.
//
// Installing says GitHub may show us the repository. It does not say who on
// Buffalo Projects it is for, so a token is only made for a person GitHub
// itself says can read that repository: the account they signed in with.
// Anything GitHub doesn't answer plainly is a no.

import { createSign } from "node:crypto";

import { z } from "zod";

import { repoFullName } from "../repoName";

import { READ_USER_AGENT } from "./userAgent";

const API = "https://api.github.com";
const FETCH_TIMEOUT_MS = 8_000;

export interface GitHubAppConfig {
  readonly appId: string;
  /** The app's private key, as the PEM GitHub gave. */
  readonly privateKey: string;
  /** The app's name in its GitHub address: github.com/apps/<slug>. */
  readonly slug: string;
}

export interface GitHubIdentity {
  readonly id: number;
  readonly login: string;
}

/**
 * The app this server reads private repositories as, from `GITHUB_APP_ID`,
 * `GITHUB_APP_SLUG` and `GITHUB_APP_PRIVATE_KEY` (the PEM, or the PEM in
 * base64). Null until all three are set: private repositories stay unread.
 */
export function githubAppConfig(): GitHubAppConfig | null {
  const appId = process.env["GITHUB_APP_ID"]?.trim();
  const slug = process.env["GITHUB_APP_SLUG"]?.trim();
  const key = process.env["GITHUB_APP_PRIVATE_KEY"]?.trim();
  if (!appId || !slug || !key) {
    return null;
  }
  return {
    appId,
    slug,
    privateKey: key.includes("BEGIN")
      ? key.replace(/\\n/gu, "\n")
      : Buffer.from(key, "base64").toString("utf8"),
  };
}

/** Where a person installs the app on the repositories they choose. */
export function githubAppInstallLink(
  config: GitHubAppConfig | null = githubAppConfig(),
): string | null {
  return config
    ? `https://github.com/apps/${encodeURIComponent(config.slug)}/installations/new`
    : null;
}

/** The app's own sign-in to GitHub: good for ten minutes, never sent anywhere else. */
function appJwt(config: GitHubAppConfig): string {
  const part = (value: Readonly<Record<string, string | number>>) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const at = Math.floor(Date.now() / 1000);
  // Issued a minute ago, as GitHub asks, so a slow clock never refuses it.
  const body = `${part({ alg: "RS256", typ: "JWT" })}.${part({ iat: at - 60, exp: at + 540, iss: config.appId })}`;
  const signature = createSign("RSA-SHA256")
    .update(body)
    .sign(config.privateKey, "base64url");
  return `${body}.${signature}`;
}

const installationSchema = z.looseObject({
  id: z.number().int(),
  suspended_at: z.string().nullish(),
});
const tokenSchema = z.looseObject({
  token: z.string().min(1),
  /** What this token may read, as GitHub says it: { issues: "read" }. */
  permissions: z.record(z.string(), z.string()).default({}).catch({}),
});
/** "none" is not here: a person GitHub gives no access is a no. */
const accessSchema = z.looseObject({
  permission: z.enum(["admin", "write", "read"]),
  user: z.object({ id: z.number().int().positive() }),
});

/** One call to GitHub; null for anything but a plain yes. A body makes it a POST. */
async function answer<T extends z.ZodType>(
  fetcher: typeof fetch,
  url: string,
  authorization: string,
  schema: T,
  body?: string,
): Promise<z.infer<T> | null> {
  const headers = new Headers({
    Accept: "application/vnd.github+json",
    Authorization: authorization,
    "User-Agent": READ_USER_AGENT,
    "X-GitHub-Api-Version": "2022-11-28",
  });
  const init: RequestInit = {
    headers,
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  };
  if (body !== undefined) {
    headers.set("Content-Type", "application/json");
    init.method = "POST";
    init.body = body;
  }
  try {
    const response = await fetcher(url, init);
    if (!response.ok) {
      return null;
    }
    return schema.safeParse(await response.json()).data ?? null;
  } catch {
    return null;
  }
}

/** A token for one private repository, and which newer reads its owner allowed. */
export interface PrivateRepoAccess {
  readonly token: string;
  readonly issues: boolean;
  readonly pulls: boolean;
}

/**
 * A token that reads one private repository, or null. Made only when the app
 * is installed there and GitHub confirms access for the linked account ID; the
 * token reaches that repository alone and lasts an hour. An installation from
 * before the app asked for issues and pull requests keeps every other read:
 * what it may not see is said, never assumed empty.
 */
export async function privateRepoAccess(
  fullName: string,
  identity: GitHubIdentity,
  deps: {
    readonly config: GitHubAppConfig;
    readonly fetcher?: typeof fetch | undefined;
  },
): Promise<PrivateRepoAccess | null> {
  const name = repoFullName(fullName);
  if (!name) {
    return null;
  }
  const fetcher = deps.fetcher ?? fetch;
  let app: string;
  try {
    app = `Bearer ${appJwt(deps.config)}`;
  } catch {
    // A key that doesn't sign: say so once here, and read nothing privately.
    console.error("[record-read] GITHUB_APP_PRIVATE_KEY is not a usable key");
    return null;
  }
  const installation = await answer(
    fetcher,
    `${API}/repos/${name}/installation`,
    app,
    installationSchema,
  );
  if (!installation || installation.suspended_at) {
    return null;
  }
  const made = await answer(
    fetcher,
    `${API}/app/installations/${installation.id}/access_tokens`,
    app,
    tokenSchema,
    JSON.stringify({ repositories: [name.split("/")[1]] }),
  );
  if (!made) {
    return null;
  }
  const access = await answer(
    fetcher,
    `${API}/repos/${name}/collaborators/${encodeURIComponent(identity.login)}/permission`,
    `Bearer ${made.token}`,
    accessSchema,
  );
  // A different account may have taken the login since it was linked.
  return access?.user.id === identity.id
    ? {
        token: made.token,
        issues: Object.hasOwn(made.permissions, "issues"),
        pulls: Object.hasOwn(made.permissions, "pull_requests"),
      }
    : null;
}
