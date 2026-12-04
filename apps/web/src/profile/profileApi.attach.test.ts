import { afterEach, describe, expect, it, vi } from "vitest";

import { profileApi } from "./profileApi";

/** Answers the next request with this status and body, and records the call. */
function answer(status: number, body: string) {
  const fetcher = vi.fn(
    async () =>
      new Response(body, {
        status,
        headers: { "content-type": "application/json" },
      }),
  );
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

afterEach(() => vi.unstubAllGlobals());

describe("profileApi.attachAddress", () => {
  it("puts the address on the project", async () => {
    const fetcher = answer(200, JSON.stringify({ ok: true }));
    expect(
      await profileApi.attachAddress(
        "link/named-hot-sauce",
        "hotsauce.example.com",
      ),
    ).toEqual({ ok: true });
    expect(fetcher).toHaveBeenCalledWith(
      "/api/project-import/links",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({
          id: "link/named-hot-sauce",
          url: "hotsauce.example.com",
        }),
      }),
    );
  });

  it("turns a 422 into words, keeping the GitHub hint", async () => {
    answer(
      422,
      JSON.stringify({
        error: "That’s a repo. Connect GitHub to read it.",
        code: "github",
      }),
    );
    expect(
      await profileApi.attachAddress("me/app", "github.com/me/app"),
    ).toEqual({
      ok: false,
      error: "That’s a repo. Connect GitHub to read it.",
      github: true,
    });
    answer(422, JSON.stringify({ error: "That page didn’t answer." }));
    expect(
      await profileApi.attachAddress("me/app", "down.example.com"),
    ).toEqual({ ok: false, error: "That page didn’t answer." });
  });

  it("throws anything else, as every other request does", async () => {
    answer(404, JSON.stringify({ error: "Not found" }));
    await expect(
      profileApi.attachAddress("them/app", "x.example.com"),
    ).rejects.toThrow("Not found");
  });
});
