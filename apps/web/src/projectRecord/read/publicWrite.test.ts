import { describe, expect, it } from "vitest";

import { readProjectFacts, readSourcedEvents } from "../sourceReadStore";
import {
  detachSource,
  loadProject,
  personGrant,
  readProjectSources,
} from "../store";

import { addAddressProject, attachAddress } from "./claim";
import { fakeWeb, json, text } from "./testWeb";
import { readPublicInto } from "./write";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const now = new Date("2026-12-14T12:00:00.000Z");
const later = new Date("2026-12-14T13:00:00.000Z");
const latest = new Date("2026-12-14T14:00:00.000Z");
const longAgo = new Date("2026-01-01T00:00:00.000Z");

const GROUP = "https://www.meetup.com/buffalo-hardware/";

const meetupPage = (going: number, description = "We build things.") => ({
  props: {
    pageProps: {
      __APOLLO_STATE__: {
        "Group:1": {
          name: "Buffalo Hardware Night",
          description,
          stats: { memberCounts: { all: 212 } },
        },
        "Event:1": {
          title: "Solder and snacks",
          dateTime: "2026-12-03T18:00:00-05:00",
          eventUrl: "https://www.meetup.com/buffalo-hardware/events/1/",
          going: { totalCount: going },
        },
      },
    },
  },
});

const nextPage = (data: ReturnType<typeof meetupPage>, description = "") =>
  text(
    `<html><head><meta name="description" content="${description}"></head><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(data)}</script></html>`,
    "text/html",
  );

/** Meetup's public pages; `description` is what the group's owner wrote about it. */
function meetup(going = 14) {
  let group = nextPage(meetupPage(going));
  const web = fakeWeb({
    [`${GROUP}events/?type=past`]: nextPage(meetupPage(going)),
    [GROUP]: () => group(),
  });
  return {
    deps: {
      publicFetcher: (url: string, init: RequestInit) => web.fetch(url, init),
    },
    calls: web.calls,
    /** The group's owner writes this into its description. */
    describe: (words: string) => {
      group = nextPage(meetupPage(going, words));
    },
  };
}

/** Every document directly in one top-level collection. */
function docsIn(
  fixture: ReturnType<typeof createFirestoreFixture>,
  collection: string,
) {
  return [...fixture.values.entries()]
    .filter(([path]) => {
      const parts = path.split("/");
      return parts.length === 2 && parts[0] === collection;
    })
    .map(([, data]) => data);
}

async function sourcesOf(
  fixture: ReturnType<typeof createFirestoreFixture>,
  uid: string,
  projectId: string,
) {
  return (await readProjectSources(fixture.db, personGrant(uid), projectId))
    .sources;
}

describe("adding something made beyond GitHub", () => {
  it("waits for the code on the group's own page before it reads or names anything, then reads it all", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("builders/ana", { name: "Ana", status: "active" });
    const web = meetup();
    const { projectId } = await addAddressProject(
      fixture.db,
      "ana",
      "https://www.meetup.com/buffalo-hardware/events/",
      now,
      web.deps,
    );
    // Named by the address pasted, nothing read, no address held.
    expect((await loadProject(fixture.db, projectId)).name).toBe(
      "buffalo-hardware",
    );
    const [waiting] = await sourcesOf(fixture, "ana", projectId);
    expect(waiting).toMatchObject({
      kind: "events",
      url: GROUP,
      proof: { code: expect.stringMatching(/^bp-[a-z0-9]{6}$/u) },
    });
    expect(web.calls).toHaveLength(0);
    // Holding no address: there is no source key document at all.
    expect(docsIn(fixture, "recordSourceKeys")).toEqual([]);
    expect(await readProjectFacts(fixture.db, projectId)).toEqual([]);

    // Checked before the code is up: still waiting, and it says where it goes.
    const early = await attachAddress(
      fixture.db,
      "ana",
      projectId,
      GROUP,
      later,
      web.deps,
    );
    expect(early.confirm).toMatchObject({
      code: waiting!.proof!.code,
      service: "Meetup",
      place: "the group's description",
    });
    expect(early.line).toBe(
      `Not confirmed yet: add ${waiting!.proof!.code} to the group's description on Meetup, then check again.`,
    );

    // The owner puts the code in the group's description: confirmed and read.
    web.describe(`We build things. ${waiting!.proof!.code.toUpperCase()}`);
    const confirmed = await attachAddress(
      fixture.db,
      "ana",
      projectId,
      GROUP,
      latest,
      web.deps,
    );
    expect(confirmed).toMatchObject({ confirm: null });
    expect(confirmed.line).toMatch(/is confirmed and read/u);
    const project = await loadProject(fixture.db, projectId);
    expect(project.name).toBe("Buffalo Hardware Night");
    const [held] = await sourcesOf(fixture, "ana", projectId);
    expect(held?.proof).toBeUndefined();
    const events = await readSourcedEvents(
      fixture.db,
      personGrant("ana"),
      projectId,
      longAgo,
      new Set(["release", "measure"]),
    );
    expect(events.map((e) => [e.kind, e.title, e.actor.kind])).toEqual(
      expect.arrayContaining([
        ["release", "Hosted: Solder and snacks (14 people going)", "source"],
        ["measure", "212 members on Meetup", "source"],
      ]),
    );
    const facts = await readProjectFacts(fixture.db, projectId);
    expect(facts[0]?.lines.map((l) => l.text)).toContain(
      "1 event hosted in the last twelve weeks, per Meetup",
    );

    // Pasting it again is the same project, and reading it again adds nothing.
    const again = await addAddressProject(
      fixture.db,
      "ana",
      GROUP,
      latest,
      web.deps,
    );
    expect(again.projectId).toBe(projectId);
    const reread = await readPublicInto(
      fixture.db,
      "ana",
      projectId,
      held!,
      latest,
      web.deps,
    );
    expect(reread).toMatchObject({ read: true, events: 0 });
  });

  it("lets someone else paste the same unconfirmed address; the first to show its code keeps it, and the other copy is taken off", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("builders/ana", { name: "Ana", status: "active" });
    fixture.seed("builders/bo", { name: "Bo", status: "active" });
    const web = meetup();
    const bo = await addAddressProject(fixture.db, "bo", GROUP, now, web.deps);
    // Bo pasted it first, but pasting proves nothing: Ana can still add it.
    const ana = await addAddressProject(
      fixture.db,
      "ana",
      GROUP,
      now,
      web.deps,
    );
    expect(ana.projectId).not.toBe(bo.projectId);
    const [anaSource] = await sourcesOf(fixture, "ana", ana.projectId);
    const [boSource] = await sourcesOf(fixture, "bo", bo.projectId);
    expect(anaSource!.proof!.code).not.toBe(boSource!.proof!.code);

    // Bo's code isn't Ana's: showing Bo's never confirms Ana's.
    web.describe(boSource!.proof!.code);
    const wrong = await attachAddress(
      fixture.db,
      "ana",
      ana.projectId,
      GROUP,
      later,
      web.deps,
    );
    expect(wrong.confirm).not.toBeNull();

    // Ana runs the group: her code goes up and she confirms it.
    web.describe(anaSource!.proof!.code);
    await attachAddress(
      fixture.db,
      "ana",
      ana.projectId,
      GROUP,
      later,
      web.deps,
    );
    expect(docsIn(fixture, "recordSourceKeys")).toEqual([
      expect.objectContaining({ projectId: ana.projectId }),
    ]);

    // Bo's copy is taken off the next time it is looked at, in plain words.
    const lost = await addAddressProject(
      fixture.db,
      "bo",
      GROUP,
      latest,
      web.deps,
    ).catch((error: Error) => error);
    expect(lost).toBeInstanceOf(Error);
    expect((lost as Error).message).toMatch(/confirmed that address/u);
    const boAgain = await attachAddress(
      fixture.db,
      "bo",
      bo.projectId,
      GROUP,
      latest,
      web.deps,
    ).catch((error: Error) => error);
    expect((boAgain as Error).message).toMatch(/first/u);
    expect(await sourcesOf(fixture, "bo", bo.projectId)).toEqual([]);

    // Unlinking a copy that never held the address leaves Ana's alone.
    const bo2 = await addAddressProject(
      fixture.db,
      "bo",
      "https://lu.ma/buffalo-night",
      latest,
      web.deps,
    );
    const [lumaCopy] = await sourcesOf(fixture, "bo", bo2.projectId);
    await detachSource(
      fixture.db,
      personGrant("bo"),
      bo2.projectId,
      lumaCopy!.id,
      latest,
    );
    expect(docsIn(fixture, "recordSourceKeys")).toHaveLength(1);
  });

  it("refuses an Etsy shop at paste in one plain line: Etsy refuses automated reads", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("builders/ana", { name: "Ana", status: "active" });
    const web = fakeWeb({});
    await expect(
      addAddressProject(
        fixture.db,
        "ana",
        "https://www.etsy.com/shop/AnaMakes?ref=x",
        now,
        { publicFetcher: (url, init) => web.fetch(url, init) },
      ),
    ).rejects.toThrow(
      "Etsy doesn’t allow automated readers, so Buffalo Projects can’t read it. Paste your own site for it instead.",
    );
    expect(web.calls).toHaveLength(0);
    expect(docsIn(fixture, "projectRecords")).toEqual([]);
  });

  it("reads a Shopify store on its own domain as a store once its homepage shows the code", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("builders/ana", { name: "Ana", status: "active" });
    let homepage = text("", "text/html");
    const web = fakeWeb({
      "https://anabakes.com/": () => homepage(),
      "https://anabakes.com/products.json?limit=1": json({ products: [] }),
      "https://anabakes.com/products.json?limit=250": json({
        products: [
          {
            id: 7,
            title: "Sponge candy",
            handle: "sponge",
            created_at: "2026-11-01T00:00:00Z",
          },
        ],
      }),
    });
    const deps = {
      publicFetcher: (url: string, init: RequestInit) => web.fetch(url, init),
    };
    const { projectId } = await addAddressProject(
      fixture.db,
      "ana",
      "https://anabakes.com/",
      now,
      deps,
    );
    const [source] = await sourcesOf(fixture, "ana", projectId);
    homepage = text(
      `<meta property="og:description" content="Sponge candy from Buffalo &middot; ${source!.proof!.code}">`,
      "text/html",
    );
    const again = await addAddressProject(
      fixture.db,
      "ana",
      "https://anabakes.com/",
      later,
      deps,
    );
    expect(again).toMatchObject({ projectId });
    const events = await readSourcedEvents(
      fixture.db,
      personGrant("ana"),
      projectId,
      longAgo,
      new Set(["release"]),
    );
    expect(events.map((e) => e.title)).toEqual(["Listed: Sponge candy"]);
  });
});
