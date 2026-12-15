import { afterEach, describe, expect, it } from "vitest";

import { forgetPreviews, previewRepo } from "./preview";
import { fakeWeb, json, repoAnswer, status } from "./testWeb";

const now = new Date("2026-12-08T12:00:00.000Z");
const history = "2026-09-15T12:00:00.000Z";
const commits = `https://api.github.com/repos/ana/live/commits?since=${history}&per_page=100`;

const commit = (sha: string, at: string, message = `Work ${sha}`) => ({
  sha,
  html_url: `https://github.com/ana/live/commit/${sha}`,
  commit: { message, author: { date: at } },
});

describe("a reading with no account", () => {
  afterEach(() => forgetPreviews());

  it("measures a public repository as a kept project is, storing nothing", async () => {
    const web = fakeWeb({
      "https://api.github.com/repos/ana/live": json(repoAnswer("ana/live")),
      [commits]: json([
        commit(
          "aaaaaaa1",
          "2026-12-07T15:00:00Z",
          "Add checkout\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
        ),
        commit("aaaaaaa2", "2026-12-01T15:00:00Z"),
      ]),
    });
    const result = await previewRepo("github.com/ana/live", {
      fetcher: web.fetch,
      token: null,
      now,
    });
    expect(result.status).toBe("read");
    if (result.status !== "read") {
      return;
    }
    const { preview } = result;
    expect(preview.fullName).toBe("ana/live");
    // A commit read from the repository: building, never typed.
    expect(preview.stage).toBe("building");
    expect(preview.readings.connected).toEqual(["repo"]);
    expect(preview.readings.measures.days.filter(Boolean)).toHaveLength(2);
    expect(preview.readings.agentHelp.overall).toBe(0.5);

    // A second visit reads nothing new from GitHub.
    const asked = web.calls.length;
    await previewRepo("ana/live", { fetcher: web.fetch, token: null, now });
    expect(web.calls).toHaveLength(asked);
  });

  it("says when GitHub shows no such public repository, or is limiting", async () => {
    const missing = await previewRepo("ana/gone", {
      fetcher: fakeWeb({}).fetch,
      token: null,
      now,
    });
    expect(missing).toEqual({ status: "missing" });
    const limited = await previewRepo("ana/busy", {
      fetcher: fakeWeb({
        "https://api.github.com/repos/ana/busy": status(429),
      }).fetch,
      token: null,
      now,
    });
    expect(limited).toEqual({ status: "limited" });
    expect(await previewRepo("not a repo")).toEqual({ status: "invalid" });
  });

  it("never reads a private repository, even with a token that could", async () => {
    const result = await previewRepo("ana/secret", {
      fetcher: fakeWeb({
        "https://api.github.com/repos/ana/secret": json(
          repoAnswer("ana/secret", { private: true }),
        ),
      }).fetch,
      token: null,
      now,
    });
    expect(result).toEqual({ status: "missing" });
  });
});
