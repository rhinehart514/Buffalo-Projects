import { describe, expect, it } from "vitest";

import {
  loadProject,
  personGrant,
  readProjectFacts,
  readProjectSources,
  readSourcedEvents,
} from "../store";

import { addAddressProject } from "./claim";
import { fakeWeb, json, text } from "./testWeb";
import { readPublicInto } from "./write";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const now = new Date("2026-12-14T12:00:00.000Z");
const longAgo = new Date("2026-01-01T00:00:00.000Z");

const meetupPage = (going: number) => ({
  props: {
    pageProps: {
      __APOLLO_STATE__: {
        "Group:1": {
          name: "Buffalo Hardware Night",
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

function meetup(going = 14) {
  const web = fakeWeb({
    "https://www.meetup.com/buffalo-hardware/events/?type=past": text(
      `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(meetupPage(going))}</script>`,
      "text/html",
    ),
  });
  return {
    publicFetcher: (url: string, init: RequestInit) => web.fetch(url, init),
  };
}

describe("adding something made beyond GitHub", () => {
  it("makes a Meetup group its own project, named by Meetup, with every event it hosted", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("builders/ana", { name: "Ana", status: "active" });
    const { projectId } = await addAddressProject(
      fixture.db,
      "ana",
      "https://www.meetup.com/buffalo-hardware/events/",
      now,
      meetup(),
    );
    const project = await loadProject(fixture.db, projectId);
    expect(project.name).toBe("Buffalo Hardware Night");
    const { sources } = await readProjectSources(
      fixture.db,
      personGrant("ana"),
      projectId,
    );
    expect(sources.map((s) => [s.kind, s.url])).toEqual([
      ["events", "https://www.meetup.com/buffalo-hardware/"],
    ]);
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
      "https://www.meetup.com/buffalo-hardware/",
      now,
      meetup(),
    );
    expect(again.projectId).toBe(projectId);
    const reread = await readPublicInto(
      fixture.db,
      "ana",
      projectId,
      sources[0]!,
      now,
      meetup(),
    );
    expect(reread).toMatchObject({ read: true, events: 0 });
  });

  it("keeps an Etsy shop as an unread source: Etsy refuses automated reads", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("builders/ana", { name: "Ana", status: "active" });
    const web = fakeWeb({});
    const { projectId } = await addAddressProject(
      fixture.db,
      "ana",
      "https://www.etsy.com/shop/AnaMakes?ref=x",
      now,
      { publicFetcher: (url, init) => web.fetch(url, init) },
    );
    const { sources } = await readProjectSources(
      fixture.db,
      personGrant("ana"),
      projectId,
    );
    expect(sources.map((s) => [s.kind, s.label])).toEqual([
      ["store", "AnaMakes"],
    ]);
    expect(web.calls).toHaveLength(0);
  });

  it("reads a Shopify store on its own domain as a store", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("builders/ana", { name: "Ana", status: "active" });
    const web = fakeWeb({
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
    const { projectId } = await addAddressProject(
      fixture.db,
      "ana",
      "https://anabakes.com/",
      now,
      { publicFetcher: (url, init) => web.fetch(url, init) },
    );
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
