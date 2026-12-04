import { describe, expect, it } from "vitest";

import type { ImportedProject } from "./github";
import type { ImportState } from "./model";
import { namedProject } from "./named";
import {
  readImportState,
  recheckSites,
  setChoice,
  setProjectSite,
  SITES_PER_BUILDER,
} from "./store";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date("2026-12-02T06:00:00.000Z");
const site = {
  url: "https://shop.example.com/",
  status: 200,
  checkedAt: "2026-12-01T06:00:00.000Z",
};

function repo(fullName: string, extra: Partial<ImportedProject> = {}) {
  const [owner = "", name = ""] = fullName.split("/");
  const project: ImportedProject = {
    fullName,
    name,
    owner,
    ownerIsOrg: false,
    private: false,
    description: null,
    topics: [],
    languages: [],
    liveUrl: null,
    liveUrlSource: null,
    liveStatus: null,
    lastDeploy: null,
    deployHistory: [],
    iconUrl: null,
    pictureUrl: null,
    lastCommit: null,
    pushedAt: "2026-11-01T00:00:00.000Z",
    commits30d: 0,
    commitsCapped: false,
    agentCommits30d: 0,
    activeDays30d: 0,
    people: [],
    agents: [],
    stage: "building",
    findings: [],
    ...extra,
  };
  return project;
}

function seedState(
  fixture: ReturnType<typeof createFirestoreFixture>,
  extra: Partial<ImportState> = {},
) {
  fixture.seed("builders/u1/projectImport/state", {
    login: "me",
    importedAt: "2026-11-01T00:00:00.000Z",
    source: "push",
    projects: [repo("me/app")],
    linked: [namedProject({ name: "Hot Sauce" }, NOW)],
    choices: {},
    ...extra,
  });
}

/** Answers every address with the status the map names; anything else throws. */
function answering(statuses: Record<string, number>) {
  const asked: string[] = [];
  const fetcher: typeof fetch = async (input) => {
    const url = String(input);
    asked.push(url);
    const status = statuses[url];
    if (status === undefined) {
      throw new TypeError("offline");
    }
    return new Response(null, { status });
  };
  return { asked, fetcher };
}

describe("an owner's choice never touches the address", () => {
  it("keeps a stored site through a rename, a picture and a level, and never takes one from the choice", async () => {
    const fixture = createFirestoreFixture();
    seedState(fixture, { choices: { "me/app": { show: true, site } } });
    await setChoice("u1", "me/app", { show: true, title: "App" }, fixture.db);
    await setChoice(
      "u1",
      "me/app",
      {
        show: true,
        picture: "https://example.com/p.png",
        site: { url: "https://evil.example.com/", status: 200, checkedAt: "x" },
      },
      fixture.db,
    );
    await setChoice(
      "u1",
      "me/app",
      { show: true, sharing: "public", public: true },
      fixture.db,
    );
    const state = await readImportState("u1", fixture.db);
    expect(state?.choices["me/app"]?.site).toEqual(site);
  });

  it("can't give a site to an entry that has none", async () => {
    const fixture = createFirestoreFixture();
    seedState(fixture);
    await setChoice(
      "u1",
      "me/app",
      {
        show: true,
        site: { url: "https://evil.example.com/", status: 200, checkedAt: "x" },
      },
      fixture.db,
    );
    const state = await readImportState("u1", fixture.db);
    expect(state?.choices["me/app"]).toEqual({ show: true });
  });
});

describe("setProjectSite", () => {
  it("keeps the address on the entry and flags the builder for the nightly check", async () => {
    const fixture = createFirestoreFixture();
    seedState(fixture);
    const named = namedProject({ name: "Hot Sauce" }, NOW).fullName;
    const kept = await setProjectSite(
      "u1",
      named,
      site,
      {
        description: "Small-batch hot sauce.",
        pictureUrl: "https://shop.example.com/og.png",
        iconUrl: "https://shop.example.com/icon.png",
      },
      fixture.db,
    );
    expect(kept).toBe(true);
    const state = await readImportState("u1", fixture.db);
    // An entry with no choice yet keeps its default show (an idea starts
    // off the grid), plus the site.
    expect(state?.choices[named]).toEqual({ show: false, site });
    expect(state?.linked?.[0]).toMatchObject({
      description: "Small-batch hot sauce.",
      pictureUrl: "https://shop.example.com/og.png",
      iconUrl: "https://shop.example.com/icon.png",
    });
  });

  it("never writes over what the owner said", async () => {
    const fixture = createFirestoreFixture();
    const named = namedProject(
      { name: "Hot Sauce", line: "My own words." },
      NOW,
    );
    seedState(fixture, { linked: [named] });
    await setProjectSite(
      "u1",
      named.fullName,
      site,
      { description: "The page's words.", pictureUrl: null, iconUrl: null },
      fixture.db,
    );
    const state = await readImportState("u1", fixture.db);
    expect(state?.linked?.[0]?.description).toBe("My own words.");
  });

  it("refuses an entry that isn't theirs, and an empty or missing state", async () => {
    const fixture = createFirestoreFixture();
    seedState(fixture);
    expect(await setProjectSite("u1", "them/app", site, null, fixture.db)).toBe(
      false,
    );
    expect(await setProjectSite("u2", "me/app", site, null, fixture.db)).toBe(
      false,
    );
    expect(fixture.values.has("builders/u2/projectImport/state")).toBe(false);
  });
});

describe("a malformed stored site", () => {
  it("is dropped on read instead of failing the whole table", async () => {
    const fixture = createFirestoreFixture();
    seedState(fixture, {
      choices: {
        "me/app": { show: true, site: { url: "not a url", status: "200" } },
      },
    });
    const state = await readImportState("u1", fixture.db);
    expect(state?.choices["me/app"]?.show).toBe(true);
    expect(state?.choices["me/app"]?.site).toBeUndefined();
  });
});

describe("recheckSites", () => {
  it("keeps what each address answered, and an address that didn't answer as no status", async () => {
    const fixture = createFirestoreFixture();
    const shop = repo("link/shop.example.com", {
      owner: "link",
      liveUrl: "https://shop.example.com/",
    });
    seedState(fixture, {
      projects: [repo("me/app"), repo("me/quiet")],
      linked: [shop],
      choices: {
        "me/app": {
          show: true,
          site: { ...site, url: "https://app.example.com/" },
        },
        "me/quiet": { show: false, title: "Quiet" },
        [shop.fullName]: { show: true },
      },
    });
    const { asked, fetcher } = answering({
      "https://app.example.com/": 200,
    });
    expect(
      await recheckSites("u1", {
        db: fixture.db,
        fetchImpl: fetcher,
        now: NOW,
      }),
    ).toEqual({ checked: 2 });
    expect(asked.sort()).toEqual([
      "https://app.example.com/",
      "https://shop.example.com/",
    ]);
    const state = await readImportState("u1", fixture.db);
    expect(state?.choices["me/app"]?.site).toEqual({
      url: "https://app.example.com/",
      status: 200,
      checkedAt: NOW.toISOString(),
    });
    // A thing added by its address gets its check as a site; nothing removed.
    expect(state?.choices[shop.fullName]).toEqual({
      show: true,
      site: {
        url: "https://shop.example.com/",
        status: null,
        checkedAt: NOW.toISOString(),
      },
    });
    expect(state?.linked).toHaveLength(1);
    expect(state?.choices["me/quiet"]).toEqual({ show: false, title: "Quiet" });
  });

  it("reads at most its share of addresses for one builder", async () => {
    const fixture = createFirestoreFixture();
    const linked = Array.from({ length: 40 }, (_, index) =>
      repo(`link/shop-${index}.example.com`, {
        owner: "link",
        liveUrl: `https://shop-${index}.example.com/`,
      }),
    );
    const projects = Array.from({ length: 15 }, (_, index) =>
      repo(`me/app-${index}`),
    );
    seedState(fixture, {
      projects,
      linked,
      choices: Object.fromEntries(
        projects.map((project, index) => [
          project.fullName,
          {
            show: true,
            site: { ...site, url: `https://app-${index}.example.com/` },
          },
        ]),
      ),
    });
    const { asked, fetcher } = answering({});
    const result = await recheckSites("u1", {
      db: fixture.db,
      fetchImpl: fetcher,
      now: NOW,
    });
    expect(result).toEqual({ checked: SITES_PER_BUILDER });
    expect(asked).toHaveLength(SITES_PER_BUILDER);
  });

  it("does nothing for a builder with no import, or nothing to read", async () => {
    const fixture = createFirestoreFixture();
    const { asked, fetcher } = answering({});
    expect(
      await recheckSites("nobody", { db: fixture.db, fetchImpl: fetcher }),
    ).toEqual({ checked: 0 });
    seedState(fixture);
    expect(
      await recheckSites("u1", { db: fixture.db, fetchImpl: fetcher }),
    ).toEqual({ checked: 0 });
    expect(asked).toEqual([]);
  });

  it("never reads an address that isn't public", async () => {
    const fixture = createFirestoreFixture();
    seedState(fixture, {
      choices: {
        "me/app": {
          show: true,
          site: { ...site, url: "https://169.254.169.254/latest" },
        },
      },
    });
    const { asked, fetcher } = answering({});
    await recheckSites("u1", { db: fixture.db, fetchImpl: fetcher, now: NOW });
    expect(asked).toEqual([]);
    expect(
      (await readImportState("u1", fixture.db))?.choices["me/app"]?.site
        ?.status,
    ).toBeNull();
  });
});
