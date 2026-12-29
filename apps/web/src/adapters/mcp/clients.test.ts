import type { JSONRPCRequest } from "@modelcontextprotocol/sdk/types.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { registerCapabilityTool } from "./capabilityTools";

import { handlePublicMcpRequest } from "../../../app/mcp/handler";

import { findingCapabilities } from "@/capabilities/finding";
import { personOwner } from "@/kernel/asks";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { defineCapability } from "@/kernel/contract";
import { createMemoryKeep } from "@/kernel/keep";
import { createKernel, type Kernel } from "@/kernel/kernel";
import type { ActorGrant } from "@/kernel/who";
import { signedInMcp } from "@/test/signedInMcp";

/*
 * Every client there is, against the real endpoint: the version Claude, ChatGPT
 * and Cursor speak and the one after it, each with a key and without. The jobs
 * a person asks for are in scripts/mcp-eval.
 */

type Params = NonNullable<JSONRPCRequest["params"]>;
type Overrides = NonNullable<Parameters<typeof signedInMcp>[1]>;

const META = "io.modelcontextprotocol/";
const OLDER = "2025-11-25";
const MODERN = "2026-07-28";
const versions = [OLDER, MODERN] as const;
type Version = (typeof versions)[number];

const answerSchema = z.object({
  result: z
    .looseObject({
      tools: z.array(z.looseObject({ name: z.string() })).optional(),
      structuredContent: z.looseObject({}).optional(),
      isError: z.boolean().optional(),
    })
    .optional(),
  error: z.object({ code: z.number(), message: z.string() }).optional(),
});

/** One message as a client of this version sends it. */
async function send(
  version: Version,
  keyed: boolean,
  method: string,
  params: Params = {},
  overrides: Overrides = {},
) {
  const headers = new Headers({
    Accept: "application/json, text/event-stream",
    "Content-Type": "application/json",
    "MCP-Protocol-Version": version,
  });
  const name = z.string().safeParse(params["name"]).data;
  if (version === MODERN) {
    headers.set("Mcp-Method", method);
    if (name) {
      headers.set("Mcp-Name", name);
    }
  }
  const request = new Request("https://buffaloprojects.com/mcp", {
    method: "POST",
    headers,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params:
        version === MODERN
          ? {
              ...params,
              _meta: {
                [`${META}protocolVersion`]: MODERN,
                [`${META}clientCapabilities`]: {},
                [`${META}clientInfo`]: { name: "test", version: "1" },
              },
            }
          : params,
    }),
  });
  const response = keyed
    ? await signedInMcp(request, overrides)
    : await handlePublicMcpRequest(request, {
        limitIp: async () => ({ allowed: true }),
        countSearches: async () => undefined,
        baseUrl: () => "https://buffaloprojects.com",
        ...overrides,
      });
  return {
    status: response.status,
    signIn: response.headers.get("WWW-Authenticate"),
    ...answerSchema.parse(await response.json()),
  };
}

// The day the sample's jobs were read, so they are still open.
beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["Date"],
    now: new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt),
  });
});
afterEach(() => {
  vi.useRealTimers();
});

const connect = (version: Version, keyed: boolean) =>
  version === MODERN
    ? send(version, keyed, "server/discover")
    : send(version, keyed, "initialize", {
        protocolVersion: version,
        capabilities: {},
        clientInfo: { name: "test", version: "1" },
      });

describe.each(versions)("a client that speaks %s", (version) => {
  it.each([
    ["with a key", true],
    ["without one", false],
  ])("connects, lists and searches %s", async (_, keyed) => {
    const hello = await connect(version, keyed);
    expect(hello.status).toBe(200);
    expect(JSON.stringify(hello.result)).toContain(version);
    expect(JSON.stringify(hello.result)).toContain("Buffalo Projects");

    const listed = await send(version, keyed, "tools/list");
    const names = listed.result?.tools?.map(({ name }) => name);
    expect(names).toEqual(
      expect.arrayContaining(["search_jobs", "search_events", "buffalo.now"]),
    );

    const found = await send(version, keyed, "tools/call", {
      name: "search_jobs",
      arguments: { limit: 1 },
    });
    expect(found.status).toBe(200);
    expect(found.result?.structuredContent).toMatchObject({
      jobs: [expect.objectContaining({ applicationUrl: expect.any(String) })],
      credit: expect.stringContaining("Buffalo Projects"),
    });
  });

  it("is asked to sign in when it reaches for somebody's own work", async () => {
    const refused = await send(version, false, "tools/call", {
      name: "buffalo.now",
      arguments: {},
    });
    expect(refused.status).toBe(401);
    expect(refused.signIn).toContain(
      "https://buffaloprojects.com/.well-known/oauth-protected-resource/mcp",
    );
    expect(refused.result?.isError).toBe(true);
  });

  it("is asked to sign in again when its key stopped working", async () => {
    const refused = await send(
      version,
      true,
      "tools/list",
      {},
      { authenticate: async () => null },
    );
    expect(refused.status).toBe(401);
    expect(refused.signIn).toContain("resource_metadata=");
  });

  it("asks before something changes, and only the person can say yes", async () => {
    const posted = vi.fn();
    const post = defineCapability({
      name: "post_sign",
      title: "Post a sign",
      about: "Posts a sign on the door.",
      by: "test",
      effect: "acts",
      needs: "record",
      input: z.strictObject({ words: z.string().max(60) }),
      output: z.object({}),
      asks: ({ words }, ctx) => ({
        words: `Post “${words}” on the door?`,
        owner: personOwner(ctx.who?.principalId ?? ""),
        page: "https://buffaloprojects.com/yes",
      }),
      run({ words }) {
        posted(words);
        return {};
      },
    });
    const keep = createMemoryKeep();
    const as = (who: ActorGrant): Kernel => {
      const kernel: Kernel = createKernel({
        capabilities: [post, ...findingCapabilities(() => kernel)],
        keep,
        who,
      });
      return kernel;
    };
    const overrides: Overrides = {
      createServer: (_, who) => {
        const server = new McpServer({ name: "test", version: "1" });
        const kernel = as(who);
        for (const each of kernel.list()) {
          registerCapabilityTool(server, kernel, each);
        }
        return server;
      },
    };
    const call = async (name: string, args: Params) =>
      (
        await send(
          version,
          true,
          "tools/call",
          { name, arguments: args },
          overrides,
        )
      ).result;
    const asked = await call("buffalo.post_sign", { words: "Back at 3" });
    const { waits } = z
      .object({
        waits: z.object({ ask: z.string(), words: z.string(), link: z.url() }),
      })
      .parse(asked?.structuredContent);
    expect(waits.words).toBe("Post “Back at 3” on the door?");
    expect(waits.link).toContain("https://buffaloprojects.com/yes");
    // Asking again is the same question, and still nothing has happened.
    const again = await call("buffalo.post_sign", { words: "Back at 3" });
    expect(again?.structuredContent).toMatchObject({
      waits: { ask: waits.ask },
    });
    const state = async () =>
      (await call("what_happened", { ask: waits.ask }))?.structuredContent;
    expect(await state()).toMatchObject({ state: "waiting" });
    expect(posted).not.toHaveBeenCalled();

    const person: ActorGrant = {
      actor: { kind: "person", id: "uid-test" },
      principalId: "uid-test",
      scopes: "person",
      projectIds: null,
    };
    await expect(
      as({ ...person, principalId: "uid-other" }).decide(
        waits.ask,
        undefined,
        true,
      ),
    ).rejects.toThrow();
    await as(person).decide(waits.ask, undefined, true);
    expect(posted).toHaveBeenCalledExactlyOnceWith("Back at 3");
    expect(await state()).toMatchObject({ state: "done" });
  });
});
