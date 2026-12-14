import { describe, expect, it } from "vitest";

import {
  classifyAddress,
  hostedOn,
  parseFeed,
  readPublicSource,
  recognizePublic,
  type Fetcher,
} from "./public";
import { fakeWeb, json, status, text } from "./testWeb";

const now = new Date("2026-12-14T12:00:00.000Z");
const since = new Date("2026-09-21T12:00:00.000Z");

function web(routes: Parameters<typeof fakeWeb>[0]): {
  fetcher: Fetcher;
  calls: ReturnType<typeof fakeWeb>["calls"];
} {
  const fake = fakeWeb(routes);
  return { fetcher: (url, init) => fake.fetch(url, init), calls: fake.calls };
}

const recognized = (address: string) => recognizePublic(new URL(address));

describe("recognizing a pasted address", () => {
  it("reads each service from the address alone, in one form per thing", () => {
    expect(
      recognized("https://www.youtube.com/@BuffaloMakes/videos"),
    ).toMatchObject({
      kind: "channel",
      reader: "youtube",
      ref: "https://www.youtube.com/@BuffaloMakes",
    });
    expect(recognized("https://ana.substack.com/p/a-post")).toMatchObject({
      kind: "channel",
      reader: "feed",
      ref: "https://ana.substack.com",
    });
    expect(
      recognized("https://podcasts.apple.com/us/podcast/the-show/id1200361736"),
    ).toMatchObject({
      reader: "podcast",
      ref: "https://podcasts.apple.com/podcast/id1200361736",
    });
    expect(recognized("https://www.npmjs.com/package/@ana/Tool")).toMatchObject(
      {
        kind: "package",
        reader: "npm",
        label: "@ana/tool",
      },
    );
    expect(recognized("https://pypi.org/project/Requests/")).toMatchObject({
      reader: "pypi",
      label: "requests",
    });
    expect(recognized("https://huggingface.co/spaces/ana/demo")).toMatchObject({
      reader: "huggingface",
      ref: "https://huggingface.co/spaces/ana/demo",
    });
    expect(recognized("https://lu.ma/TechBuffalo")).toMatchObject({
      kind: "events",
      reader: "luma",
      ref: "https://luma.com/TechBuffalo",
    });
    expect(
      recognized("https://www.meetup.com/Buffalo-WordPress/events/"),
    ).toMatchObject({
      reader: "meetup",
      ref: "https://www.meetup.com/buffalo-wordpress/",
    });
    expect(
      recognized("https://www.kickstarter.com/projects/ana/bike-light?ref=x"),
    ).toMatchObject({
      kind: "campaign",
      reader: "kickstarter",
      label: "Bike light",
    });
    expect(recognized("https://example.com/feed.xml")).toMatchObject({
      reader: "feed",
    });
  });

  it("keeps a service that refuses automated reads, marked as not read", () => {
    expect(recognized("https://www.etsy.com/shop/AnaMakes")).toMatchObject({
      kind: "store",
      reader: null,
      service: "Etsy",
    });
    expect(
      recognized("https://www.eventbrite.com/o/buffalo-night-123"),
    ).toMatchObject({
      kind: "events",
      reader: null,
      label: "Buffalo night",
    });
  });

  it("leaves an ordinary site, the service's own pages and GitHub alone", () => {
    expect(recognized("https://anabakes.com")).toBeNull();
    expect(recognized("https://luma.com/discover")).toBeNull();
    expect(recognized("https://www.meetup.com/find/")).toBeNull();
    expect(recognized("https://www.youtube.com/watch?v=abc")).toBeNull();
    expect(recognized("https://github.com/ana/tool")).toBeNull();
  });

  it("says what an app is hosted on only when its own address says so", () => {
    expect(hostedOn(new URL("https://bakery.lovable.app"))).toBe("Lovable");
    expect(hostedOn(new URL("https://tool-ana.vercel.app/x"))).toBe("Vercel");
    expect(hostedOn(new URL("https://vercel.app"))).toBeNull();
    expect(hostedOn(new URL("https://notvercel.app"))).toBeNull();
    expect(hostedOn(new URL("https://anabakes.com"))).toBeNull();
  });

  it("asks a store on its own domain whether Shopify answers there", async () => {
    const yes = web({
      "https://anabakes.com/products.json?limit=1": json({ products: [] }),
    });
    expect(
      await classifyAddress(new URL("https://anabakes.com/"), {
        fetcher: yes.fetcher,
      }),
    ).toMatchObject({
      kind: "store",
      reader: "shopify",
      ref: "https://anabakes.com",
    });
    const no = web({});
    expect(
      await classifyAddress(new URL("https://anabakes.com/"), {
        fetcher: no.fetcher,
      }),
    ).toBeNull();
    // A Lovable app is a site: no store is asked about.
    const none = web({});
    expect(
      await classifyAddress(new URL("https://x.lovable.app"), {
        fetcher: none.fetcher,
      }),
    ).toBeNull();
    expect(none.calls).toHaveLength(0);
  });
});

describe("reading a feed", () => {
  it("reads RSS and Atom, CDATA and entities included", () => {
    expect(
      parseFeed(`<rss><channel><title>Ana &amp; Co</title>
        <item><title><![CDATA[First <b>post</b>]]></title><link>https://ana.dev/1</link>
          <pubDate>Tue, 01 Dec 2026 10:00:00 GMT</pubDate><guid>a1</guid></item>
      </channel></rss>`),
    ).toEqual({
      name: "Ana & Co",
      items: [
        {
          id: "a1",
          title: "First post",
          link: "https://ana.dev/1",
          at: "2026-12-01T10:00:00.000Z",
        },
      ],
    });
    expect(
      parseFeed(`<feed><title>Videos</title><entry><id>yt:video:x</id><title>Build day</title>
        <link rel="alternate" href="https://www.youtube.com/watch?v=x"/>
        <published>2026-12-02T15:00:00+00:00</published></entry></feed>`).items,
    ).toEqual([
      {
        id: "yt:video:x",
        title: "Build day",
        link: "https://www.youtube.com/watch?v=x",
        at: "2026-12-02T15:00:00.000Z",
      },
    ]);
  });

  it("turns a channel's videos in the last twelve weeks into what went live", async () => {
    const { fetcher } = web({
      "https://www.youtube.com/@ana": text(
        '<html>"externalId":"UCabcdefghijklmnopqrstuv"</html>',
        "text/html",
      ),
      "https://www.youtube.com/feeds/videos.xml?channel_id=UCabcdefghijklmnopqrstuv":
        text(
          `<feed><title>Ana Builds</title>
          <entry><id>yt:video:new</id><title>Shipping day</title><link rel="alternate" href="https://www.youtube.com/watch?v=new"/><published>2026-12-10T12:00:00+00:00</published></entry>
          <entry><id>yt:video:old</id><title>Last spring</title><link rel="alternate" href="https://www.youtube.com/watch?v=old"/><published>2026-04-01T12:00:00+00:00</published></entry>
        </feed>`,
          "application/atom+xml",
        ),
    });
    const read = await readPublicSource(
      "youtube",
      { id: "s1", url: "https://www.youtube.com/@ana", label: "@ana" },
      { fetcher, now, since },
    );
    expect(read?.name).toBe("Ana Builds");
    expect(read?.events).toEqual([
      expect.objectContaining({
        kind: "release",
        title: "Video: Shipping day",
        at: "2026-12-10T12:00:00.000Z",
        url: "https://www.youtube.com/watch?v=new",
        sourceId: "s1",
      }),
    ]);
    expect(read?.lines.map((l) => l.text)).toEqual([
      "Latest video: Shipping day, 2026-12-10",
      "1 video in the last twelve weeks, per its feed",
    ]);
  });
});

describe("reading what people make beyond GitHub", () => {
  it("reads every npm version in the window and last week's downloads", async () => {
    const { fetcher } = web({
      "https://registry.npmjs.org/@ana%2Ftool": json({
        name: "@ana/tool",
        description: "A tool",
        time: {
          created: "2025-01-01T00:00:00.000Z",
          modified: "2026-12-01T00:00:00.000Z",
          "1.0.0": "2025-06-01T00:00:00.000Z",
          "1.1.0": "2026-11-20T00:00:00.000Z",
        },
      }),
      "https://api.npmjs.org/downloads/point/last-week/@ana/tool": json({
        downloads: 1234,
      }),
    });
    const read = await readPublicSource(
      "npm",
      {
        id: "s",
        url: "https://www.npmjs.com/package/@ana/tool",
        label: "@ana/tool",
      },
      { fetcher, now, since },
    );
    expect(read?.events.map((e) => [e.title, e.url])).toEqual([
      [
        "Released @ana/tool 1.1.0",
        "https://www.npmjs.com/package/@ana/tool/v/1.1.0",
      ],
    ]);
    expect(read?.measures).toEqual([
      expect.objectContaining({ name: "Downloads last week", value: 1234 }),
    ]);
  });

  it("lists a Shopify store's products by when each was made, not republished", async () => {
    const { fetcher } = web({
      "https://anabakes.com/products.json?limit=250": json({
        products: [
          {
            id: 1,
            title: "Sponge candy",
            handle: "sponge",
            created_at: "2026-11-01T00:00:00Z",
            published_at: "2026-12-13T00:00:00Z",
          },
          {
            id: 2,
            title: "Loaf",
            handle: "loaf",
            created_at: "2024-01-01T00:00:00Z",
            published_at: "2026-12-13T00:00:00Z",
          },
        ],
      }),
    });
    const read = await readPublicSource(
      "shopify",
      { id: "s", url: "https://anabakes.com", label: "anabakes.com" },
      { fetcher, now, since },
    );
    expect(read?.events.map((e) => [e.title, e.at])).toEqual([
      ["Listed: Sponge candy", "2026-11-01T00:00:00.000Z"],
    ]);
    expect(read?.measures).toEqual([
      expect.objectContaining({ name: "Products listed", value: 2 }),
    ]);
  });

  it("reads events a Luma calendar hosted, and its followers", async () => {
    const page = {
      props: {
        pageProps: {
          initialData: {
            data: {
              calendar: { api_id: "cal-1", name: "TechBuffalo" },
              follower_count: 119,
              upcoming_event_count: 2,
            },
          },
        },
      },
    };
    const { fetcher } = web({
      "https://luma.com/TechBuffalo": text(
        `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(page)}</script>`,
        "text/html",
      ),
      "https://api.lu.ma/calendar/get-items?calendar_api_id=cal-1&period=past&pagination_limit=50":
        json({
          entries: [
            {
              event: {
                api_id: "evt-1",
                name: "Build Day",
                start_at: "2026-11-10T13:30:00.000Z",
                url: "8keimn1y",
              },
            },
            {
              event: {
                api_id: "evt-0",
                name: "Long ago",
                start_at: "2025-01-10T13:30:00.000Z",
                url: "old",
              },
            },
          ],
        }),
    });
    const read = await readPublicSource(
      "luma",
      { id: "s", url: "https://luma.com/TechBuffalo", label: "TechBuffalo" },
      { fetcher, now, since },
    );
    expect(read?.name).toBe("TechBuffalo");
    expect(read?.events).toEqual([
      expect.objectContaining({
        title: "Hosted: Build Day",
        url: "https://luma.com/8keimn1y",
      }),
    ]);
    expect(read?.measures).toEqual([
      expect.objectContaining({ name: "Followers", value: 119 }),
    ]);
  });

  it("reads a Meetup group's past events with who went, and its members", async () => {
    const page = {
      props: {
        pageProps: {
          __APOLLO_STATE__: {
            "Group:1": {
              name: "Buffalo WordPress",
              stats: { memberCounts: { all: 1409 } },
            },
            "Event:316976904": {
              title: "Monthly meetup",
              dateTime: "2026-12-03T18:00:00-05:00",
              eventUrl:
                "https://www.meetup.com/buffalo-wordpress/events/316976904/",
              going: { totalCount: 9 },
            },
          },
        },
      },
    };
    const { fetcher } = web({
      "https://www.meetup.com/buffalo-wordpress/events/?type=past": text(
        `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(page)}</script>`,
        "text/html",
      ),
    });
    const read = await readPublicSource(
      "meetup",
      {
        id: "s",
        url: "https://www.meetup.com/buffalo-wordpress/",
        label: "buffalo-wordpress",
      },
      { fetcher, now, since },
    );
    expect(read?.events.map((e) => [e.title, e.at])).toEqual([
      ["Hosted: Monthly meetup (9 people going)", "2026-12-03T23:00:00.000Z"],
    ]);
    expect(read?.measures).toEqual([
      expect.objectContaining({ name: "Members", value: 1409 }),
    ]);
  });

  it("reads a Kickstarter campaign's backers and pledge without naming a currency", async () => {
    const { fetcher } = web({
      "https://www.kickstarter.com/projects/ana/bike-light/stats.json": json({
        project: {
          state: "successful",
          state_changed_at: 1_793_500_000,
          backers_count: 412,
          pledged: "38200.5",
        },
      }),
    });
    const read = await readPublicSource(
      "kickstarter",
      {
        id: "s",
        url: "https://www.kickstarter.com/projects/ana/bike-light",
        label: "Bike light",
      },
      { fetcher, now, since },
    );
    expect(read?.events.map((e) => e.title)).toEqual([
      "Kickstarter campaign funded",
    ]);
    expect(read?.lines.map((l) => l.text)).toContain(
      "38,200.5 pledged, in the campaign's own currency",
    );
  });

  it("writes nothing when a service doesn't answer as it does in public", async () => {
    const { fetcher } = web({
      "https://www.kickstarter.com/projects/ana/gone/stats.json": status(403),
    });
    expect(
      await readPublicSource(
        "kickstarter",
        {
          id: "s",
          url: "https://www.kickstarter.com/projects/ana/gone",
          label: "Gone",
        },
        { fetcher, now, since },
      ),
    ).toBeNull();
  });
});
