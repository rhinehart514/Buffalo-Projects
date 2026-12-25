import { createVerify, generateKeyPairSync } from "node:crypto";

import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  githubAppInstallLink,
  privateRepoAccess,
  type GitHubAppConfig,
} from "./githubApp";
import { fakeWeb, json } from "./testWeb";

const keys = generateKeyPairSync("rsa", { modulusLength: 2048 });
const config: GitHubAppConfig = {
  appId: "4242",
  slug: "buffalo-projects",
  privateKey: keys.privateKey.export({ type: "pkcs1", format: "pem" }),
};

const INSTALLATION = "https://api.github.com/repos/ana/secret/installation";
const TOKENS = "https://api.github.com/app/installations/7/access_tokens";
const ana = { login: "ana", id: 11 };
const access = (login: string) =>
  `https://api.github.com/repos/ana/secret/collaborators/${login}/permission`;

function web(installation: Parameters<typeof json>[0] = { id: 7 }) {
  return fakeWeb({
    [INSTALLATION]: json(installation),
    [TOKENS]: json({ token: "ghs_one" }),
    [access("ana")]: json({ permission: "admin", user: { id: ana.id } }),
    [access("bo")]: json({ permission: "read", user: { id: 12 } }),
    [access("cy")]: json({ permission: "none", user: { id: 13 } }),
  });
}

describe("a token for a private repository", () => {
  it("is made when the app is installed there and GitHub says the person can read it", async () => {
    const w = web();
    await expect(
      privateRepoAccess("ana/secret", ana, { config, fetcher: w.fetch }),
    ).resolves.toMatchObject({ token: "ghs_one" });
    await expect(
      privateRepoAccess(
        "ana/secret",
        { login: "bo", id: 12 },
        { config, fetcher: w.fetch },
      ),
    ).resolves.toMatchObject({ token: "ghs_one" });
    // GitHub is asked as the app, signed with its key, for under ten minutes.
    const [call] = w.calls;
    const [head = "", claims = "", signature = ""] = (
      call?.headers["authorization"] ?? ""
    )
      .replace("Bearer ", "")
      .split(".");
    expect(
      createVerify("RSA-SHA256")
        .update(`${head}.${claims}`)
        .verify(keys.publicKey, signature, "base64url"),
    ).toBe(true);
    const { iss, iat, exp } = z
      .object({ iss: z.string(), iat: z.number(), exp: z.number() })
      .parse(JSON.parse(Buffer.from(claims, "base64url").toString()));
    expect(iss).toBe("4242");
    expect(exp - iat).toBeLessThanOrEqual(600);
    // The person is asked about with the token for that one repository.
    expect(w.calls.at(2)?.headers["authorization"]).toBe("Bearer ghs_one");
  });

  it("says whether the owner allowed issues and pull requests, never guessing yes", async () => {
    const granted = async (permissions?: Record<string, string>) => {
      const w = web();
      return privateRepoAccess("ana/secret", ana, {
        config,
        fetcher: (input, init) =>
          String(input) === TOKENS
            ? Promise.resolve(Response.json({ token: "ghs_one", permissions }))
            : w.fetch(input, init),
      });
    };
    expect(await granted()).toMatchObject({ issues: false, pulls: false });
    expect(await granted({ issues: "read" })).toMatchObject({
      issues: true,
      pulls: false,
    });
    expect(
      await granted({ issues: "read", pull_requests: "read" }),
    ).toMatchObject({ issues: true, pulls: true });
  });

  it("is refused to someone GitHub gives no access, or one GitHub doesn't know", async () => {
    const w = web();
    for (const login of ["cy", "nobody"]) {
      await expect(
        privateRepoAccess(
          "ana/secret",
          { login, id: 13 },
          { config, fetcher: w.fetch },
        ),
      ).resolves.toBeNull();
    }
  });

  it("refuses permission granted to a different account that took the linked login", async () => {
    await expect(
      privateRepoAccess(
        "ana/secret",
        { login: "ana", id: 99 },
        {
          config,
          fetcher: web().fetch,
        },
      ),
    ).resolves.toBeNull();
  });

  it("is never made where the app isn't installed, or is suspended", async () => {
    const w = web();
    await expect(
      privateRepoAccess("ana/other", ana, { config, fetcher: w.fetch }),
    ).resolves.toBeNull();
    // Not installed: nothing past the first question is asked.
    expect(w.calls).toHaveLength(1);
    const suspended = web({ id: 7, suspended_at: "2026-12-01T00:00:00Z" });
    await expect(
      privateRepoAccess("ana/secret", ana, {
        config,
        fetcher: suspended.fetch,
      }),
    ).resolves.toBeNull();
    expect(suspended.calls).toHaveLength(1);
  });

  it("links to where the app is installed, only when there is an app", () => {
    expect(githubAppInstallLink(config)).toBe(
      "https://github.com/apps/buffalo-projects/installations/new",
    );
    expect(githubAppInstallLink(null)).toBeNull();
  });
});
