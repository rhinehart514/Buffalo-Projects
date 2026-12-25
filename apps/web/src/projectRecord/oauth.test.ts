// @vitest-environment node
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  acceptableRedirectUri,
  authorizationServerMetadata,
  clientRegistrationSchema,
  OAuthError,
  parseAuthorizeRequest,
  parseClientRegistration,
  pkceMatches,
  protectedResourceMetadata,
  redirectLabel,
  redirectMatches,
  sameResource,
} from "./oauth";

const SITE = "https://buffaloprojects.com";
const VERIFIER = "a".repeat(43) + "-._~verifier";
const CHALLENGE = createHash("sha256").update(VERIFIER).digest("base64url");

function authorizeQuery(
  overrides: Readonly<Record<string, string | null>> = {},
) {
  const query = new URLSearchParams({
    client_id: "bpc_abcdefghijklmnopqrstuv",
    redirect_uri: "https://claude.ai/api/mcp/auth_callback",
    response_type: "code",
    code_challenge: CHALLENGE,
    code_challenge_method: "S256",
    state: "xyz",
    resource: `${SITE}/api/agent/mcp`,
  });
  for (const [name, value] of Object.entries(overrides)) {
    if (value === null) {
      query.delete(name);
    } else {
      query.set(name, value);
    }
  }
  return query;
}

describe("discovery", () => {
  // A client only ever learns these addresses from here, so one the app does
  // not serve is a sign-in that cannot start.
  it("sends a client only to addresses this site serves", () => {
    const { authorization_servers, resource } = protectedResourceMetadata(SITE);
    const server = authorizationServerMetadata(SITE);
    expect(authorization_servers).toEqual([server.issuer]);
    for (const address of [
      resource,
      server.authorization_endpoint,
      server.token_endpoint,
      server.registration_endpoint,
    ]) {
      const { origin, pathname } = new URL(address);
      expect(origin).toBe(SITE);
      const folder = path.join(process.cwd(), "app", pathname);
      expect(
        ["route.ts", "page.tsx"].some((file) =>
          existsSync(path.join(folder, file)),
        ),
        `${pathname} is served`,
      ).toBe(true);
    }
  });

  it("signs in at /mcp too, so one address serves everyone", () => {
    expect(protectedResourceMetadata(SITE, "/mcp").resource).toBe(
      `${SITE}/mcp`,
    );
    expect(sameResource(`${SITE}/mcp`, SITE)).toBe(true);
    expect(sameResource(`${SITE}/mcp?via=registry`, SITE)).toBe(true);
    expect(sameResource(`${SITE}/api/agent/mcp/`, SITE)).toBe(true);
    expect(sameResource(`${SITE}/mcp/other`, SITE)).toBe(false);
    expect(sameResource(`https://evil.test/mcp`, SITE)).toBe(false);
    expect(
      parseAuthorizeRequest(authorizeQuery({ resource: `${SITE}/mcp` }), SITE)
        .resource,
    ).toBe(`${SITE}/mcp`);
  });

  it("never offers the retired loops scope, or managing a project", () => {
    for (const { scopes_supported: offered } of [
      protectedResourceMetadata(SITE),
      authorizationServerMetadata(SITE),
    ]) {
      expect(offered).toContain("read");
      expect(offered).not.toContain("loops");
      expect(offered).not.toContain("manage");
    }
  });
});

describe("redirects", () => {
  it.each([
    ["https://claude.ai/api/mcp/auth_callback", true],
    ["https://chatgpt.com/connector_platform_oauth_redirect", true],
    ["http://localhost:6274/oauth/callback", true],
    ["http://127.0.0.1:33418/", true],
    ["cursor://anysphere.cursor-retrieval/oauth/user-buffalo/callback", true],
    ["vscode://vscode.github-authentication/did-authenticate", true],
    ["http://evil.example/callback", false],
    ["https://claude.ai/cb#frag", false],
    ["javascript:alert(1)", false],
    ["data:text/html,hi", false],
    ["file:///etc/passwd", false],
    ["not a url", false],
  ])("%s accepted: %s", (uri, ok) => {
    expect(acceptableRedirectUri(uri)).toBe(ok);
  });

  it("lets a loopback port change but nothing else", () => {
    expect(
      redirectMatches("http://127.0.0.1:1000/cb", "http://127.0.0.1:2000/cb"),
    ).toBe(true);
    expect(
      redirectMatches(
        "http://127.0.0.1:1000/cb",
        "http://127.0.0.1:2000/other",
      ),
    ).toBe(false);
    expect(
      redirectMatches("https://claude.ai/cb", "https://claude.ai/cb/"),
    ).toBe(false);
    expect(
      redirectMatches("https://a.example:1/cb", "https://a.example:2/cb"),
    ).toBe(false);
  });

  it("tells the person where they go back to", () => {
    expect(redirectLabel("https://claude.ai/api/mcp/auth_callback")).toBe(
      "claude.ai",
    );
    expect(redirectLabel("http://localhost:1/cb")).toBe(
      "an app on this computer",
    );
    expect(redirectLabel("cursor://x/cb")).toBe("the cursor app");
  });
});

const register = (body: Readonly<Record<string, string | string[]>>) =>
  parseClientRegistration(clientRegistrationSchema.safeParse(body));

describe("registration", () => {
  it("keeps a name and unique redirects", () => {
    expect(
      register({
        client_name: "Claude",
        redirect_uris: ["https://claude.ai/cb", "https://claude.ai/cb"],
        grant_types: ["authorization_code", "refresh_token"],
      }),
    ).toEqual({ name: "Claude", redirectUris: ["https://claude.ai/cb"] });
  });

  it("refuses a redirect off this machine over http, and markup in names", () => {
    expect(() =>
      register({ redirect_uris: ["http://evil.example/cb"] }),
    ).toThrow(OAuthError);
    expect(() =>
      register({
        client_name: "<script>",
        redirect_uris: ["https://a.example/cb"],
      }),
    ).toThrow(OAuthError);
  });
});

describe("authorize requests", () => {
  it("reads a well-formed request", () => {
    expect(parseAuthorizeRequest(authorizeQuery(), SITE)).toEqual({
      clientId: "bpc_abcdefghijklmnopqrstuv",
      redirectUri: "https://claude.ai/api/mcp/auth_callback",
      codeChallenge: CHALLENGE,
      state: "xyz",
      resource: `${SITE}/api/agent/mcp`,
    });
  });

  it.each([
    [{ code_challenge: null }],
    [{ code_challenge_method: "plain" }],
    [{ response_type: "token" }],
    [{ client_id: null }],
    [{ resource: "https://elsewhere.example/mcp" }],
  ])("refuses %o", (overrides) => {
    expect(() =>
      parseAuthorizeRequest(authorizeQuery(overrides), SITE),
    ).toThrow(OAuthError);
  });
});

describe("PKCE", () => {
  it("matches only the verifier behind the challenge", () => {
    expect(pkceMatches(VERIFIER, CHALLENGE)).toBe(true);
    expect(pkceMatches(`${VERIFIER}x`, CHALLENGE)).toBe(false);
    expect(pkceMatches("short", CHALLENGE)).toBe(false);
  });
});
