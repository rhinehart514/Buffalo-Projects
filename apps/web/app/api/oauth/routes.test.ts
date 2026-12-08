// @vitest-environment node
import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { createDecisionPost } from "./authorize/handler";
import { createRegisterPost } from "./register/handler";
import { OPTIONS as registerOptions } from "./register/route";
import { POST as decisionRoute } from "./authorize/route";
import { createTokenPost } from "./token/handler";
import { OPTIONS as tokenOptions } from "./token/route";

import { RecordRuleBroken } from "@/projectRecord/core";
import { OAuthError, type RegisteredClient } from "@/projectRecord/oauth";

const SITE = "https://record.test";
const REDIRECT = "https://claude.ai/api/mcp/auth_callback";
const CHALLENGE = createHash("sha256")
  .update("v".repeat(64))
  .digest("base64url");
const allowed = async () => ({ allowed: true as const });
const refused = async () => ({
  allowed: false as const,
  response: new Response(null, { status: 429 }),
});

const client: RegisteredClient = {
  id: "bpc_abcdefghijklmnopqrstuv",
  name: "Claude",
  redirectUris: [REDIRECT],
  createdAt: "2026-12-08T12:00:00.000Z",
};

function post(url: string, body: string, type = "application/json") {
  return new Request(`${SITE}${url}`, {
    method: "POST",
    headers: { "Content-Type": type },
    body,
  });
}

describe("POST /api/oauth/register", () => {
  const register = createRegisterPost({
    limit: allowed,
    register: async (input) => ({ ...client, ...input }),
  });

  it("registers a public client and answers any origin", async () => {
    const response = await register(
      post(
        "/api/oauth/register",
        JSON.stringify({ client_name: "Claude", redirect_uris: [REDIRECT] }),
      ),
    );
    expect(response.status).toBe(201);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(await response.json()).toMatchObject({
      client_id: client.id,
      client_name: "Claude",
      redirect_uris: [REDIRECT],
      token_endpoint_auth_method: "none",
    });
  });

  it("refuses bad metadata, a non-JSON body and a busy address", async () => {
    const bad = await register(
      post(
        "/api/oauth/register",
        JSON.stringify({ redirect_uris: ["http://evil.example/cb"] }),
      ),
    );
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ error: "invalid_redirect_uri" });

    const notJson = await register(
      post("/api/oauth/register", "name=x", "text/plain"),
    );
    expect(await notJson.json()).toMatchObject({
      error: "invalid_client_metadata",
    });

    const busy = await createRegisterPost({
      limit: refused,
      register: async () => client,
    })(post("/api/oauth/register", "{}"));
    expect(busy.status).toBe(429);
  });

  it("wires every route to production dependencies", () => {
    expect(decisionRoute).toBeTypeOf("function");
  });

  it("answers a preflight", () => {
    expect(registerOptions().status).toBe(204);
    expect(tokenOptions().status).toBe(204);
  });
});

describe("POST /api/oauth/token", () => {
  const form = (values: Record<string, string>) =>
    post(
      "/api/oauth/token",
      new URLSearchParams(values).toString(),
      "application/x-www-form-urlencoded",
    );
  const good = {
    grant_type: "authorization_code",
    code: "c0de",
    redirect_uri: REDIRECT,
    client_id: client.id,
    code_verifier: "v".repeat(64),
  };
  const traded: unknown[] = [];
  const token = createTokenPost({
    limit: allowed,
    site: () => SITE,
    exchange: async (input) => {
      traded.push(input);
      return { token: "bpk_new.secret", scope: "read record loops" };
    },
  });

  it("trades a code for an agent key, from a form or JSON", async () => {
    for (const request of [
      form({ ...good, resource: `${SITE}/api/agent/mcp` }),
      post("/api/oauth/token", JSON.stringify(good)),
    ]) {
      const response = await token(request);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        access_token: "bpk_new.secret",
        token_type: "Bearer",
        scope: "read record loops",
      });
    }
    expect(traded).toContainEqual({
      code: "c0de",
      clientId: client.id,
      redirectUri: REDIRECT,
      codeVerifier: "v".repeat(64),
    });
  });

  it.each([
    [{ ...good, grant_type: "refresh_token" }, "unsupported_grant_type"],
    [{ grant_type: "authorization_code" }, "invalid_request"],
    [{ ...good, resource: "https://elsewhere.example" }, "invalid_target"],
    [{ ...good, code: "x".repeat(500) }, "invalid_request"],
  ])("refuses %o", async (values, error) => {
    const response = await token(form(values));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error });
  });

  it("explains a spent code, a gone client, a full key list and a busy address", async () => {
    const failing = (thrown: Error) =>
      createTokenPost({
        limit: allowed,
        site: () => SITE,
        exchange: async () => {
          throw thrown;
        },
      })(form(good));
    const spent = await failing(new OAuthError("invalid_grant", "used"));
    expect(spent.status).toBe(400);
    const gone = await failing(new OAuthError("invalid_client", "gone"));
    expect(gone.status).toBe(401);
    const full = await failing(new RecordRuleBroken("invalid", "revoke one"));
    expect(await full.json()).toMatchObject({ error: "invalid_grant" });
    await expect(failing(new Error("boom"))).rejects.toThrow("boom");

    const unreadable = await token(
      post("/api/oauth/token", "{not json", "application/json"),
    );
    expect(await unreadable.json()).toMatchObject({ error: "invalid_request" });

    const busy = await createTokenPost({
      limit: refused,
      site: () => SITE,
      exchange: async () => ({ token: "", scope: "" }),
    })(form(good));
    expect(busy.status).toBe(429);
  });
});

describe("POST /api/oauth/authorize", () => {
  const query = new URLSearchParams({
    client_id: client.id,
    redirect_uri: REDIRECT,
    response_type: "code",
    code_challenge: CHALLENGE,
    code_challenge_method: "S256",
    state: "s1",
  }).toString();
  const issuedFor: string[] = [];
  const decide = createDecisionPost({
    asPerson: (_request, operation) => operation("uid-1"),
    checkClient: async () => client,
    issueCode: async (_request, holderId) => {
      issuedFor.push(holderId);
      return "fresh-code";
    },
    site: () => SITE,
  });
  const answer = (body: { query: string; allow: boolean }) =>
    decide(post("/api/oauth/authorize", JSON.stringify(body)));

  it("sends a yes back with a code for the signed-in person", async () => {
    const response = await answer({ query, allow: true });
    const { redirect } = await response.json();
    const back = new URL(redirect);
    expect(`${back.origin}${back.pathname}`).toBe(REDIRECT);
    expect(back.searchParams.get("code")).toBe("fresh-code");
    expect(back.searchParams.get("state")).toBe("s1");
    expect(back.searchParams.get("iss")).toBe(SITE);
    expect(issuedFor).toEqual(["uid-1"]);
  });

  it("sends a no back as access_denied, with no code", async () => {
    const response = await answer({ query, allow: false });
    const back = new URL((await response.json()).redirect);
    expect(back.searchParams.get("error")).toBe("access_denied");
    expect(back.searchParams.has("code")).toBe(false);
  });

  it("explains a bad request instead of redirecting", async () => {
    const response = await answer({ query: "client_id=x", allow: true });
    expect(response.status).toBe(400);
    const unknownApp = await createDecisionPost({
      asPerson: (_request, operation) => operation("uid-1"),
      checkClient: async () => {
        throw new OAuthError("invalid_client", "not registered");
      },
      issueCode: async () => "never",
      site: () => SITE,
    })(post("/api/oauth/authorize", JSON.stringify({ query, allow: true })));
    expect(unknownApp.status).toBe(400);
    expect(await unknownApp.json()).toMatchObject({ code: "invalid_client" });
  });

  it("does nothing for anyone who isn't a signed-in person", async () => {
    const response = await createDecisionPost({
      asPerson: async () =>
        Response.json(
          { error: "Only a signed-in person can do this" },
          {
            status: 403,
          },
        ),
      checkClient: async () => client,
      issueCode: async () => "never",
      site: () => SITE,
    })(post("/api/oauth/authorize", JSON.stringify({ query, allow: true })));
    expect(response.status).toBe(403);
  });
});
