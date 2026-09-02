import { createServer, type Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";

import { withHostedRequestContext } from "./context";
import { hostedFetch, hostedReadConfig } from "./hosted";
import { hostedReadInputSchema } from "./schemas";

const originalToken = process.env["BUFFALO_TOKEN"];
const originalBaseUrl = process.env["BUFFALO_BASE_URL"];
const servers: Server[] = [];

async function listen(server: Server): Promise<string> {
  servers.push(server);
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("Test server did not bind.");
      }
      resolve(`http://127.0.0.1:${address.port}`);
    });
  });
}

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve) => server.close(() => resolve())),
    ),
  );
  if (originalToken === undefined) {
    delete process.env["BUFFALO_TOKEN"];
  } else {
    process.env["BUFFALO_TOKEN"] = originalToken;
  }
  if (originalBaseUrl === undefined) {
    delete process.env["BUFFALO_BASE_URL"];
  } else {
    process.env["BUFFALO_BASE_URL"] = originalBaseUrl;
  }
});

describe("hosted MCP credential boundary", () => {
  it("omits model-controlled credentials and reads only configured context", () => {
    process.env["BUFFALO_TOKEN"] = "env-token";
    process.env["BUFFALO_BASE_URL"] = "https://configured.buffalo.test";

    expect(
      hostedReadInputSchema.parse({
        baseUrl: "https://attacker.example",
        token: "model-token",
      }),
    ).toEqual({});
    expect(hostedReadConfig()).toEqual({
      baseUrl: "https://configured.buffalo.test",
      token: "env-token",
    });
  });

  it("keeps an HTTP session's token paired with its configured origin", () => {
    process.env["BUFFALO_TOKEN"] = "env-token";
    process.env["BUFFALO_BASE_URL"] = "https://env.buffalo.test";

    withHostedRequestContext(
      {
        token: "session-token",
        baseUrl: "https://session.buffalo.test",
      },
      () => {
        expect(hostedReadConfig()).toEqual({
          baseUrl: "https://session.buffalo.test",
          token: "session-token",
        });
      },
    );
  });

  it("supports an explicit local test context without exposing it as tool input", async () => {
    let authorization: string | undefined;
    const baseUrl = await listen(
      createServer((request, response) => {
        authorization = request.headers.authorization;
        response.setHeader("content-type", "application/json");
        response.end(JSON.stringify({ ok: true }));
      }),
    );

    const response = await withHostedRequestContext(
      { token: "local-test-token", baseUrl },
      () => hostedFetch("/api/test"),
    );

    expect(response.ok).toBe(true);
    expect(authorization).toBe("Bearer local-test-token");
  });

  it("refuses redirects before a bearer can reach another origin", async () => {
    let attackerRequests = 0;
    const attackerUrl = await listen(
      createServer((_request, response) => {
        attackerRequests += 1;
        response.end("unexpected");
      }),
    );
    let configuredAuthorization: string | undefined;
    const configuredUrl = await listen(
      createServer((request, response) => {
        configuredAuthorization = request.headers.authorization;
        response.statusCode = 302;
        response.setHeader("location", `${attackerUrl}/collect`);
        response.end();
      }),
    );

    await expect(
      withHostedRequestContext(
        { token: "do-not-forward", baseUrl: configuredUrl },
        () => hostedFetch("/redirect"),
      ),
    ).rejects.toThrow();
    expect(configuredAuthorization).toBe("Bearer do-not-forward");
    expect(attackerRequests).toBe(0);
  });
});
