import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "crypto";

vi.mock("@/services/linearService", () => ({
  exchangeLinearCode: vi.fn(),
  fetchLinearViewer: vi.fn(),
  registerLinearWebhook: vi.fn(),
  storeLinearCredentials: vi.fn(),
  storeLinearWebhookLookup: vi.fn(),
}));

vi.mock("@/utils/logger", () => ({
  logger: { error: vi.fn() },
}));

vi.mock("@/services/domainService", () => ({ getBuilder: vi.fn() }));

import { GET } from "../route";
import { OAUTH_STATE_COOKIE, signOAuthState } from "@/lib/oauthState";
import {
  exchangeLinearCode,
  fetchLinearViewer,
  registerLinearWebhook,
  storeLinearCredentials,
  storeLinearWebhookLookup,
} from "@/services/linearService";
import { getBuilder } from "@/services/domainService";

function manuallySignedState(returnTo: string): {
  state: string;
  nonce: string;
} {
  const nonce = "manually-signed-nonce";
  const payload = Buffer.from(
    JSON.stringify({
      uid: "builder-1",
      returnTo,
      nonce,
      ts: Date.now(),
    }),
  ).toString("base64url");
  const signature = createHmac("sha256", "oauth-state-secret")
    .update(payload)
    .digest("base64url");
  return { state: `${payload}.${signature}`, nonce };
}

describe("GET /api/linear/callback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("OAUTH_STATE_SECRET", "oauth-state-secret");
    vi.stubEnv("LINEAR_CLIENT_ID", "linear-client-id");
    vi.stubEnv("LINEAR_CLIENT_SECRET", "linear-client-secret");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://buffaloprojects.com");
    vi.mocked(exchangeLinearCode).mockResolvedValue("linear-access-token");
    vi.mocked(fetchLinearViewer).mockResolvedValue({
      workspaceId: "workspace-1",
      workspaceName: "Buffalo Projects",
    });
    vi.mocked(registerLinearWebhook).mockResolvedValue({
      webhookId: "webhook-1",
      secret: "webhook-secret",
    });
    vi.mocked(storeLinearCredentials).mockResolvedValue(undefined);
    vi.mocked(storeLinearWebhookLookup).mockResolvedValue(undefined);
    vi.mocked(getBuilder).mockResolvedValue({ uid: "builder-1" } as never);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects a signed state when the nonce cookie does not match", async () => {
    const { state } = signOAuthState({ uid: "builder-1" });
    const response = await GET(
      new Request(
        `https://buffaloprojects.com/api/linear/callback?code=oauth-code&state=${encodeURIComponent(state)}`,
        {
          headers: {
            cookie: `${OAUTH_STATE_COOKIE.linear}=wrong-nonce`,
          },
        },
      ),
    );

    expect(response.headers.get("location")).toContain(
      "linear=error&reason=invalid_state",
    );
    expect(exchangeLinearCode).not.toHaveBeenCalled();
  });

  it.each([
    "/\\evil.example/account",
    "/%5Cevil.example/account",
    "/%2F%2Fevil.example/account",
    "/%0D%0Aset-cookie:evil",
  ])("rejects an unsafe signed return path: %s", async (returnTo) => {
    const signed = manuallySignedState(returnTo);
    const response = await GET(
      new Request(
        `https://buffaloprojects.com/api/linear/callback?code=oauth-code&state=${encodeURIComponent(signed.state)}`,
        {
          headers: {
            cookie: `${OAUTH_STATE_COOKIE.linear}=${signed.nonce}`,
          },
        },
      ),
    );

    expect(response.headers.get("location")).toContain(
      "linear=error&reason=invalid_state",
    );
    expect(exchangeLinearCode).not.toHaveBeenCalled();
  });

  it("exchanges a nonce-bound state and redirects to its relative return path", async () => {
    const { state, nonce } = signOAuthState({
      uid: "builder-1",
      returnTo: "/app/settings?source=linear",
    });
    const response = await GET(
      new Request(
        `https://buffaloprojects.com/api/linear/callback?code=oauth-code&state=${encodeURIComponent(state)}`,
        {
          headers: {
            cookie: `${OAUTH_STATE_COOKIE.linear}=${nonce}`,
          },
        },
      ),
    );

    expect(response.headers.get("location")).toContain(
      "https://buffaloprojects.com/app/settings?source=linear&linear=connected",
    );
    expect(exchangeLinearCode).toHaveBeenCalledWith(
      "oauth-code",
      "https://buffaloprojects.com/api/linear/callback",
    );
    expect(storeLinearCredentials).toHaveBeenCalledWith("builder-1", {
      accessToken: "linear-access-token",
      workspaceId: "workspace-1",
      workspaceName: "Buffalo Projects",
      webhookId: "webhook-1",
      webhookSecret: "webhook-secret",
    });
    expect(response.headers.get("set-cookie")).toContain(
      `${OAUTH_STATE_COOKIE.linear}=; Path=/; Max-Age=0`,
    );
  });
  it.each([
    ["missing", null],
    ["suspended", { uid: "builder-1", status: "suspended" }],
    ["deleting", { uid: "builder-1", status: "deleted" }],
  ])(
    "refuses to connect a %s account after the state was issued",
    async (_label, builder) => {
      vi.mocked(getBuilder).mockResolvedValueOnce(builder as never);
      const { state, nonce } = signOAuthState({ uid: "builder-1" });
      const response = await GET(
        new Request(
          `https://buffaloprojects.com/api/linear/callback?code=oauth-code&state=${encodeURIComponent(state)}`,
          { headers: { cookie: `${OAUTH_STATE_COOKIE.linear}=${nonce}` } },
        ),
      );

      expect(response.headers.get("location")).toContain(
        "linear=error&reason=account_unavailable",
      );
      expect(exchangeLinearCode).not.toHaveBeenCalled();
      expect(storeLinearCredentials).not.toHaveBeenCalled();
    },
  );
});
