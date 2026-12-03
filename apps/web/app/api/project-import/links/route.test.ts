import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as imports from "../route";

import { PUT } from "./route";

import type { ImportedProject } from "@/projectImport/github";
import { namedProject } from "@/projectImport/named";
import { importedStage } from "@/projectImport/productState";
import { readImportState } from "@/projectImport/store";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

let fixture: ReturnType<typeof installAdminNetworkFixture>;
const named = namedProject({ name: "Hot Sauce" }, new Date());

const repo: ImportedProject = {
  ...named,
  fullName: "owner/app",
  name: "app",
  owner: "owner",
  stage: "building",
};

/** A signed-in request; `body` is already JSON. */
function call(method: string, body: string, path = "/links") {
  return new Request(`https://bp.test/api/project-import${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer token",
    },
    body,
  });
}

const asked: string[] = [];
beforeEach(() => {
  vi.stubEnv("PROJECT_IMPORT_ALLOWLIST_ONLY", "0");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  asked.length = 0;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url = String(input);
    asked.push(url);
    if (url.startsWith("https://down.example.com")) {
      return new Response("gone", { status: 404 });
    }
    return new Response(
      `<title>Hot Sauce Co</title>
       <meta name="description" content="Small-batch hot sauce.">`,
      { headers: { "Content-Type": "text/html" } },
    );
  });
  fixture = installAdminNetworkFixture("owner", "owner@example.org");
  fixture.seed("builders/owner/projectImport/state", {
    login: "",
    source: "push",
    importedAt: "2026-11-01T00:00:00.000Z",
    projects: [repo],
    linked: [named],
    choices: { [named.fullName]: { show: true } },
  });
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("PUT /api/project-import/links", () => {
  it("moves a named project from Idea to Live with the page's own words", async () => {
    const before = await readImportState("owner");
    expect(importedStage(before!.linked![0]!, Date.now()).word).toBe("Idea");

    const response = await PUT(
      call(
        "PUT",
        JSON.stringify({ id: named.fullName, url: "hotsauce.example.com" }),
      ),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(asked).toEqual(["https://hotsauce.example.com/"]);
    const state = await readImportState("owner");
    expect(state?.choices[named.fullName]).toMatchObject({
      show: true,
      site: { url: "https://hotsauce.example.com/", status: 200 },
    });
    // The page's line fills a line the owner never wrote.
    expect(state?.linked?.[0]?.description).toBe("Small-batch hot sauce.");
  });

  it("refuses a project that isn't the caller's", async () => {
    const response = await PUT(
      call(
        "PUT",
        JSON.stringify({ id: "someone/else", url: "hotsauce.example.com" }),
      ),
    );
    expect(response.status).toBe(404);
    expect(asked).toEqual([]);
  });

  it("refuses everything for someone with no import yet", async () => {
    fixture.values.delete("builders/owner/projectImport/state");
    const response = await PUT(
      call(
        "PUT",
        JSON.stringify({ id: named.fullName, url: "hotsauce.example.com" }),
      ),
    );
    expect(response.status).toBe(404);
  });

  it("sends a GitHub repository to the GitHub connection", async () => {
    const response = await PUT(
      call(
        "PUT",
        JSON.stringify({ id: "owner/app", url: "github.com/owner/app" }),
      ),
    );
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      error: "That’s a repo. Connect GitHub to read it.",
      code: "github",
    });
    expect(asked).toEqual([]);
  });

  it("says why a page couldn't be read, and keeps nothing", async () => {
    const down = await PUT(
      call("PUT", JSON.stringify({ id: "owner/app", url: "down.example.com" })),
    );
    expect(down.status).toBe(422);
    expect(await down.json()).toEqual({
      error: "That page didn’t answer. Check the address and try again.",
    });
    const internal = await PUT(
      call(
        "PUT",
        JSON.stringify({ id: "owner/app", url: "http://localhost:3000/admin" }),
      ),
    );
    expect(internal.status).toBe(422);
    expect(await internal.json()).toEqual({
      error: "That isn’t an address we can read. It needs to be a public page.",
    });
    expect(asked).toEqual(["https://down.example.com/"]);
    expect(
      (await readImportState("owner"))?.choices["owner/app"],
    ).toBeUndefined();
  });

  it("rejects a malformed body", async () => {
    const response = await PUT(
      call("PUT", JSON.stringify({ id: "no slash", url: "x" })),
    );
    expect(response.status).toBe(400);
  });
});

describe("PATCH /api/project-import and the address", () => {
  it("can neither set nor clear the address the server keeps", async () => {
    await PUT(
      call(
        "PUT",
        JSON.stringify({ id: named.fullName, url: "hotsauce.example.com" }),
      ),
    );
    const kept = (await readImportState("owner"))?.choices[named.fullName]
      ?.site;
    expect(kept).toBeDefined();

    const patched = await imports.PATCH(
      call(
        "PATCH",
        JSON.stringify({
          repo: named.fullName,
          choice: {
            show: true,
            title: "Hot Sauce",
            site: {
              url: "https://evil.example.com/",
              status: 200,
              checkedAt: "2026-12-01T00:00:00.000Z",
            },
          },
        }),
        "",
      ),
    );
    expect(patched.status).toBe(200);
    const after = (await readImportState("owner"))?.choices[named.fullName];
    expect(after).toMatchObject({ title: "Hot Sauce", site: kept });

    await imports.PATCH(
      call(
        "PATCH",
        JSON.stringify({
          repo: "owner/app",
          choice: {
            show: true,
            site: {
              url: "https://evil.example.com/",
              status: 200,
              checkedAt: "2026-12-01T00:00:00.000Z",
            },
          },
        }),
        "",
      ),
    );
    expect(
      (await readImportState("owner"))?.choices["owner/app"]?.site,
    ).toBeUndefined();
  });
});
