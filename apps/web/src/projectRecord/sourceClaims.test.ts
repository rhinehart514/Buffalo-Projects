import { describe, expect, it } from "vitest";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import { sha256, sourceKey } from "./core";
import { sourceIsHeld } from "./sourceHolderStore";
import {
  attachSource,
  createProject,
  deleteProject,
  detachSource,
  findProjectBySource,
  personGrant,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

// Who holds an address. One page is one address, on a host many people share
// too, and a claim nobody stands behind any more holds nothing.

const NOW = new Date("2027-01-01T15:00:00.000Z");
const ana = personGrant("ana");
const ben = personGrant("ben");

const site = (ref: string) => ({
  kind: "site" as const,
  ref,
  countsPublicly: true,
});

async function world() {
  const fixture = createFirestoreFixture();
  const start = (who: typeof ana, name: string) =>
    createProject(
      fixture.db,
      who,
      { name, line: "", status: "active" },
      NOW,
    ).then((project) => project.id);
  return {
    ...fixture,
    bakery: await start(ana, "Bakery"),
    barber: await start(ben, "Barber"),
  };
}

/** A claim as it was stored when a whole shared host was one address. */
async function bareClaim(
  { db, seed }: Awaited<ReturnType<typeof world>>,
  projectId: string,
  url: string,
) {
  const key = `site:${new URL(url).hostname.replace(/^www\./u, "")}`;
  const id = sha256(key).slice(0, 32);
  seed(`projectRecords/${projectId}/recordSources/${id}`, {
    id,
    projectId,
    kind: "site",
    key,
    label: url,
    url,
    countsPublicly: true,
    attachedBy: { kind: "person", id: "ana" },
    attachedAt: NOW.toISOString(),
  });
  await db
    .collection(RECORD_COLLECTIONS.sourceKeys)
    .doc(sha256(key))
    .set({ key, projectId, sourceId: id });
  return id;
}

describe("pages on a host many people share", () => {
  // Each row is one page, in every way people write its address.
  it.each([
    [
      "https://www.instagram.com/elmwood.bakery/",
      "instagram.com/Elmwood.Bakery",
      "https://instagram.com/elmwood.bakery?igsh=abc123",
      "http://m.instagram.com/elmwood.bakery/reels/",
      "https://www.instagram.com/stories/elmwood.bakery/3141592653/",
      "https://instagr.am/elmwood.bakery",
      "https://www.instagram.com/_u/elmwood.bakery",
    ],
    [
      "https://www.facebook.com/ElmwoodBakery",
      "https://facebook.com/elmwood.bakery/",
      "https://m.facebook.com/elmwoodbakery/photos?tab=album",
      "https://fb.com/ElmwoodBakery",
      "https://es-la.facebook.com/elmwoodbakery",
      "https://www.facebook.com/pg/elmwoodbakery/about/",
      "https://business.facebook.com/ElmwoodBakery/?ref=bookmarks",
    ],
    [
      "https://www.facebook.com/profile.php?id=100064512345678",
      "https://facebook.com/profile.php?sk=about&id=100064512345678",
      "https://www.facebook.com/people/Elmwood-Bakery/100064512345678/",
      "https://www.facebook.com/p/Elmwood-Bakery-100064512345678/",
      "https://www.facebook.com/pages/Elmwood-Bakery/100064512345678",
      "https://www.facebook.com/Elmwood-Bakery-100064512345678/",
      "https://www.facebook.com/100064512345678",
    ],
    [
      "https://www.tiktok.com/@elmwoodbakery",
      "https://tiktok.com/@ElmwoodBakery?lang=en&_t=8abc",
      "https://m.tiktok.com/@elmwoodbakery/video/7301234567890123456",
      "tiktok.com/elmwoodbakery",
    ],
    [
      "https://linktr.ee/elmwoodbakery",
      "http://www.linktr.ee/ElmwoodBakery/",
      "linktr.ee/elmwoodbakery?utm_source=ig",
    ],
    [
      "https://x.com/elmwoodbakery",
      "https://twitter.com/ElmwoodBakery/status/1",
    ],
    ["https://www.threads.net/@elmwood", "https://threads.com/@Elmwood/post/1"],
    [
      "https://www.linkedin.com/company/elmwood-bakery/",
      "https://ca.linkedin.com/company/Elmwood-Bakery/about/?trk=x",
    ],
    [
      "https://www.pinterest.com/elmwood/",
      "https://www.pinterest.ca/Elmwood/cakes/",
    ],
    [
      "https://bsky.app/profile/elmwood.bsky.social",
      "https://bsky.app/profile/Elmwood.bsky.social/post/3k",
    ],
    [
      "https://www.yelp.com/biz/elmwood-bakery-buffalo",
      "https://m.yelp.com/biz/elmwood-bakery-buffalo?osq=cake",
    ],
    [
      "https://sites.google.com/view/elmwood-bakery/home",
      "https://sites.google.com/view/elmwood-bakery",
    ],
  ])("knows %s however it is written", (first, ...others) => {
    const key = sourceKey("site", first);
    expect(key.split("/").length).toBeGreaterThan(1);
    for (const other of others) {
      expect([other, sourceKey("site", other)]).toEqual([other, key]);
    }
  });

  it("keeps different pages apart", () => {
    const pages = [
      "https://instagram.com/elmwood.bakery",
      "https://instagram.com/elmwoodbakery",
      "https://instagram.com/elmwood_bakery",
      "https://instagram.com/p/CabC123",
      "https://instagram.com/p/CABC123",
      "https://facebook.com/elmwoodbakery",
      "https://facebook.com/groups/elmwoodbakery",
      "https://facebook.com/profile.php?id=100064512345678",
      "https://facebook.com/profile.php?id=100064512345679",
      "https://tiktok.com/@elmwoodbakery",
      "https://tiktok.com/@elmwoodbaker",
      "https://linktr.ee/elmwoodbakery",
      "https://linktr.ee/barber",
      "https://linkedin.com/in/elmwood",
      "https://linkedin.com/company/elmwood",
      "https://docs.google.com/document/d/1AbC/edit",
      "https://docs.google.com/document/d/1aBc/edit",
    ];
    expect(new Set(pages.map((page) => sourceKey("site", page))).size).toBe(
      pages.length,
    );
  });

  it("leaves a site on its own host one address, whatever the page", () => {
    expect(sourceKey("site", "https://www.Elmwood.Example/menu?x=1")).toBe(
      "site:elmwood.example",
    );
    expect(sourceKey("site", "https://elmwood.vercel.app/shop")).toBe(
      "site:elmwood.vercel.app",
    );
    // Not the shared host, only a name that ends like one.
    expect(sourceKey("site", "https://notinstagram.com/elmwood")).toBe(
      "site:notinstagram.com",
    );
  });

  it.each([
    "https://instagram.com",
    "https://www.instagram.com/explore/",
    "facebook.com",
    "https://www.facebook.com/login/?next=%2Felmwood",
    "https://tiktok.com/",
    "https://linktr.ee",
  ])("asks for the page's own address instead of %s", (bare) => {
    expect(() => sourceKey("site", bare)).toThrow(/page’s own address/u);
  });

  it("lets every project add its own page, and a page stay one project's", async () => {
    const { db, bakery, barber } = await world();
    for (const host of [
      "instagram.com/",
      "facebook.com/",
      "tiktok.com/@",
      "linktr.ee/",
      "linkin.bio/",
    ]) {
      await attachSource(db, ana, bakery, site(`https://${host}elmwood`), NOW);
      await attachSource(db, ben, barber, site(`https://${host}fades`), NOW);
      await expect(
        attachSource(db, ben, barber, site(`https://www.${host}Elmwood`), NOW),
      ).rejects.toMatchObject({ code: "taken" });
      expect(await sourceIsHeld(db, "site", `https://${host}elmwood`)).toBe(
        true,
      );
      expect(await sourceIsHeld(db, "site", `https://${host}nobody`)).toBe(
        false,
      );
    }
  });

  // Each page's code differs by case alone, so it is kept as written.
  it.each([
    "chat.whatsapp.com/",
    "wa.me/",
    "m.me/",
    "music.youtube.com/channel/",
    "squareup.com/store/",
    "book.squareup.com/appointments/",
    "maps.google.com/?cid=",
    "eventbrite.ca/e/",
    "hub.docker.com/r/",
  ])("keeps two projects' pages on %s apart", async (host) => {
    const { db, bakery, barber } = await world();
    await attachSource(db, ana, bakery, site(`https://${host}elmwood1`), NOW);
    await attachSource(db, ben, barber, site(`https://${host}fades2`), NOW);
    await expect(
      attachSource(db, ben, barber, site(`http://www.${host}elmwood1`), NOW),
    ).rejects.toMatchObject({ code: "taken" });
  });

  it("never lets a claim on the whole host block another page", async () => {
    const all = await world();
    const { db, values, bakery, barber } = all;
    const held = await bareClaim(all, bakery, "https://instagram.com/elmwood");

    await attachSource(
      db,
      ben,
      barber,
      site("https://instagram.com/fades"),
      NOW,
    );
    // The page it was saved for is still theirs, and still found.
    await expect(
      attachSource(
        db,
        ben,
        barber,
        site("https://www.instagram.com/Elmwood/"),
        NOW,
      ),
    ).rejects.toMatchObject({ code: "taken" });
    const same = await attachSource(
      db,
      ana,
      bakery,
      site("https://instagram.com/elmwood"),
      NOW,
    );
    expect(same.id).toBe(held);
    const found = await findProjectBySource(
      db,
      ana,
      "site",
      "https://instagram.com/elmwood",
    );
    expect(found?.project.id).toBe(bakery);
    expect(
      await findProjectBySource(
        db,
        ana,
        "site",
        "https://instagram.com/someone",
      ),
    ).toBeNull();

    // Taking it off frees the page.
    await detachSource(db, ana, bakery, held, NOW);
    expect(values.has(`recordSourceKeys/${sha256("site:instagram.com")}`)).toBe(
      false,
    );
    await attachSource(
      db,
      ben,
      barber,
      site("https://instagram.com/elmwood"),
      NOW,
    );
  });
});

describe("a whole-host claim stored under another name of the host", () => {
  it.each([
    ["https://twitter.com/elmwood", "https://x.com/elmwood"],
    ["https://mobile.twitter.com/elmwood", "https://twitter.com/Elmwood"],
    ["https://m.facebook.com/elmwood", "https://www.facebook.com/elmwood"],
    ["https://fb.com/elmwood", "https://facebook.com/elmwood"],
    ["https://es-la.facebook.com/elmwood", "https://facebook.com/elmwood"],
    [
      "https://ca.linkedin.com/company/elmwood",
      "https://www.linkedin.com/company/elmwood",
    ],
    ["https://www.pinterest.ca/elmwood", "https://pinterest.com/elmwood"],
    ["https://threads.net/@elmwood", "https://www.threads.com/@elmwood"],
  ])("%s still holds %s, and no other page", async (stored, now) => {
    const all = await world();
    const { db, bakery, barber } = all;
    await bareClaim(all, bakery, stored);
    const found = await findProjectBySource(db, ana, "site", now);
    expect(found?.project.id).toBe(bakery);
    await expect(
      attachSource(db, ben, barber, site(now), NOW),
    ).rejects.toMatchObject({ code: "taken" });
    await attachSource(
      db,
      ben,
      barber,
      site(now.replace(/elmwood/iu, "fades")),
      NOW,
    );
  });
});

describe("an address whose project is gone", () => {
  const repo = {
    kind: "repo" as const,
    ref: "https://gitlab.com/elmwood/shop",
    countsPublicly: true,
  };

  it("is free again when it was attached while the project was being deleted", async () => {
    const { db, values, bakery, barber } = await world();
    // The attach lands after deletion let go of the claims it knew about and
    // before the project itself is gone.
    const real = db.recursiveDelete.bind(db);
    let raced = false;
    Object.assign(db, {
      recursiveDelete: async (target: Parameters<typeof real>[0]) => {
        if (!raced) {
          raced = true;
          await attachSource(db, ana, bakery, repo, NOW);
        }
        await real(target);
      },
    });
    await deleteProject(db, ana, bakery);
    expect(raced).toBe(true);
    expect(
      [...values.keys()].filter(
        (path) => path.startsWith("recordSourceKeys/") || path.includes(bakery),
      ),
    ).toEqual([]);
    const source = await attachSource(db, ben, barber, repo, NOW);
    expect(source.projectId).toBe(barber);
  });

  it("is free again when its claim was filed under the wrong id", async () => {
    const { db, seed, values, bakery, barber } = await world();
    const key = sourceKey(repo.kind, repo.ref);
    const source = await attachSource(db, ana, bakery, repo, NOW);
    const claim = values.get(`recordSourceKeys/${sha256(key)}`)!;
    values.delete(`recordSourceKeys/${sha256(key)}`);
    seed("recordSourceKeys/misfiled", claim);
    seed("recordSourceKeys/elsewhere", { ...claim, projectId: barber });

    await deleteProject(db, ana, bakery);
    expect(values.has("recordSourceKeys/misfiled")).toBe(false);
    // Another project's claim is never this deletion's to remove.
    expect(values.has("recordSourceKeys/elsewhere")).toBe(true);
    expect((await attachSource(db, ben, barber, repo, NOW)).id).toBe(source.id);
  });

  it("can't be added to a project that is already gone", async () => {
    const { db, values, bakery } = await world();
    await deleteProject(db, ana, bakery);
    await expect(
      attachSource(db, ana, bakery, repo, NOW),
    ).rejects.toMatchObject({ code: "not-found" });
    expect([...values.keys()].join()).not.toContain("recordSourceKeys/");
  });

  it("is free again when an older deletion left its claim behind", async () => {
    const { db, seed, values, barber } = await world();
    const key = sourceKey(repo.kind, repo.ref);
    seed(`recordSourceKeys/${sha256(key)}`, {
      key,
      projectId: "long-gone",
      sourceId: sha256(key).slice(0, 32),
    });
    expect(await sourceIsHeld(db, repo.kind, repo.ref)).toBe(false);
    await attachSource(db, ben, barber, repo, NOW);
    expect(values.get(`recordSourceKeys/${sha256(key)}`)).toMatchObject({
      projectId: barber,
    });
  });
});
