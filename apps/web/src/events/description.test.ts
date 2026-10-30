import { describe, expect, it } from "vitest";

import { dedupeEvents } from "./dedupe";
import { clipDescription, eventDescription } from "./description";
import { EVENT_FEEDS, type EventFeed } from "./feeds";
import { parseIcsFeed } from "./ics";
import { parseJsonLdEvents } from "./jsonLd";
import { parseLibCalEvents, type LibCalEventInput } from "./libcal";
import { overlay } from "./merge";
import { normalizeEventRecord } from "./pipeline";
import {
  EventsArtifactSchema,
  MAX_DESCRIPTION_LENGTH,
  PublishedEventSchema,
  type EventSourceRecord,
} from "./schema";
import { parseSheasPerformances } from "./sheas";
import { parseTribeEvents, type TribeEventInput } from "./tribe";

const NOW = new Date("2026-10-23T12:00:00Z");

function feed(id: string): EventFeed {
  const found = EVENT_FEEDS.find((candidate) => candidate.id === id);
  if (!found) {
    throw new Error(`missing feed ${id}`);
  }
  return found;
}

function ics(feedId: string, url: string, description: string) {
  const text = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    "UID:evt-1@example",
    "SUMMARY:Game Dev Night",
    "DTSTART:20261105T230000Z",
    "LOCATION:Online",
    `DESCRIPTION:${description}`,
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  return parseIcsFeed(text, feed(feedId), NOW).records[0]?.description;
}

describe("event descriptions", () => {
  it("reads HTML as plain text without buttons, shortcodes, links, or markdown", () => {
    expect(
      eventDescription(
        '<p>[vc_row][vc_column_text css=""]<a class="button" href="https://tix.example">Buy Tickets</a></p>' +
          "<p>An intimate, <strong>informal</strong> concert&#8212;sit close.</p><p>Details at https://bpo.org/x.</p>" +
          "<script>track()</script>",
      ),
    ).toBe("An intimate, informal concert—sit close. Details.");
    expect(
      eventDescription(
        "**NO FOOD IS PLANNED** \\- come fed\nBring a laptop and a project.",
      ),
    ).toBe("NO FOOD IS PLANNED - come fed Bring a laptop and a project.");
  });

  it("is null when the source says nothing beyond the name or a label", () => {
    expect(eventDescription(undefined)).toBeNull();
    expect(eventDescription("")).toBeNull();
    expect(eventDescription("<p>No Classes</p>")).toBeNull();
    expect(
      eventDescription("Buffalo Rust Meetup: Monthly", "Buffalo Rust Meetup"),
    ).toBeNull();
    expect(
      eventDescription(
        "The Buffalo Rust Meetup, monthly edition",
        "The Buffalo Rust Meetup, monthly edition",
      ),
    ).toBeNull();
  });

  it(`keeps at most ${MAX_DESCRIPTION_LENGTH} characters, cut at a sentence or a word`, () => {
    const sentence = "The orchestra plays Mozart and Brahms tonight. ";
    const long = sentence.repeat(20).trim();
    const clipped = clipDescription(long);
    expect(clipped.length).toBeLessThanOrEqual(MAX_DESCRIPTION_LENGTH);
    expect(clipped.endsWith("tonight.")).toBe(true);

    const run = "word ".repeat(200).trim();
    const cut = clipDescription(run);
    expect(cut.length).toBeLessThanOrEqual(MAX_DESCRIPTION_LENGTH);
    expect(cut.endsWith("word…")).toBe(true);
    expect(clipDescription("Short and done.")).toBe("Short and done.");
  });
});

describe("descriptions from each reader", () => {
  it("ICS: keeps Meetup's words without the group-name line", () => {
    expect(
      ics(
        "meetup-buffalogamespace",
        "https://www.meetup.com/buffalogamespace/events/1/",
        "Buffalo Game Space\\nCome join us at our monthly online game dev hangout\\, all welcome.",
      ),
    ).toBe("Come join us at our monthly online game dev hangout, all welcome.");
  });

  it("ICS: Luma's export carries only its own boilerplate, so null", () => {
    expect(
      ics(
        "luma-techbuffalo",
        "https://luma.com/abc",
        "Get up-to-date information at: https://luma.com/abc\\n\\nAddress:\\nSeneca One\\nBuffalo\\, New York\\nUnited States\\n\\nHosted by TechBuffalo",
      ),
    ).toBeNull();
  });

  it("Tribe: starts at the organizer's words when a ticket notice leads the body", () => {
    const event: TribeEventInput = {
      id: 1,
      url: "https://bpo.org/event/romeo/",
      title: "Romeo Delight",
      start_date: "2026-10-30 19:30:00",
      end_date: "2026-10-30 19:30:00",
      timezone: "America/New_York",
      description:
        '<p><a href="https://ci.ovationtix.com/1"><span>Buy Tickets</span></a></p><p><em>Subscriber Presale: April 21 &#8212; Public On Sale: April 24.</em></p><p>Romeo Delight is an award-winning Van Halen experience like no other.</p>',
      excerpt:
        "<p>Romeo Delight&nbsp;is an award-winning Van Halen experience like no other.</p>",
    };
    const [record] = parseTribeEvents(
      [{ events: [event] }],
      feed("tribe-bpo"),
      NOW,
    ).records;
    expect(record?.description).toBe(
      "Romeo Delight is an award-winning Van Halen experience like no other.",
    );

    const excerptOnly = parseTribeEvents(
      [
        {
          events: [
            {
              ...event,
              description: "",
              excerpt: "<p>A night of Van Halen hits, album by album.</p>",
            },
          ],
        },
      ],
      feed("tribe-bpo"),
      NOW,
    ).records[0];
    expect(excerptOnly?.description).toBe(
      "A night of Van Halen hits, album by album.",
    );
  });

  it("LibCal: the full description, else the short one", () => {
    const base: LibCalEventInput = {
      id: 5,
      title: "Computer Coach",
      url: "https://buffalolib.libcal.com/event/5",
      startdt: "2026-10-27 10:00:00",
      enddt: "2026-10-27 11:30:00",
      campus: "Kenmore Branch",
      description:
        "<p>Our volunteer helps with your phone, tablet, and email.</p>",
      shortdesc: "Phone help.",
    };
    const result = parseLibCalEvents(
      [{ total_results: 1, results: [base] }],
      feed("libcal-buffalo-erie-library"),
      NOW,
    );
    expect(result.records[0]?.description).toBe(
      "Our volunteer helps with your phone, tablet, and email.",
    );
  });

  it("Shea's: the show page's text blocks", () => {
    const result = parseSheasPerformances(
      JSON.stringify([
        {
          link: "https://www.sheas.org/performances/oh-mary/",
          title: { rendered: "Oh, Mary!" },
          class_list: ["performance_type-play"],
          theatre: { label: "Shea's Buffalo" },
          performances: [
            {
              performance_date: "11/04/2026",
              performance_times: [{ performance_time: "7:30 pm" }],
            },
          ],
          show_details_top: [
            {
              acf_fc_layout: "text_block",
              text: "<p><em>Oh, Mary!</em> is a dark comedy about Mary Todd Lincoln.</p>",
            },
            { acf_fc_layout: "gallery", text: "" },
          ],
        },
      ]),
      feed("sheas-performing-arts"),
      NOW,
    );
    expect(result.records[0]?.description).toBe(
      "Oh, Mary! is a dark comedy about Mary Todd Lincoln.",
    );
  });

  it("JSON-LD: Event.description", () => {
    const html = `<script type="application/ld+json">${JSON.stringify({
      "@type": "Event",
      name: "Bat Night",
      description:
        "Join a bat biologist for an evening on the trails &amp; ponds.",
      startDate: "2026-11-05T19:00:00-05:00",
      location: { "@type": "Place", name: "Tifft, Buffalo, NY" },
    })}</script>`;
    const result = parseJsonLdEvents(
      html,
      { ...feed("tribe-bpo"), format: "jsonld", url: "https://bpo.org/x" },
      NOW,
    );
    expect(result.records[0]?.description).toBe(
      "Join a bat biologist for an evening on the trails & ponds.",
    );
  });
});

describe("descriptions through merge, dedupe, and publishing", () => {
  function record(
    overrides: Partial<EventSourceRecord> & Pick<EventSourceRecord, "id">,
  ): EventSourceRecord {
    return {
      name: "Glidden Plays Bruch",
      eventFamily: "Family",
      type: "concert",
      status: "upcoming",
      dateOrCadence: "2026-10-24 7:30 PM",
      host: "Host",
      venue: "Kleinhans Music Hall, 3 Symphony Circle, Buffalo, NY 14201",
      audience: "concertgoers",
      sourceUrl: `https://example.org/${overrides.id}`,
      imagePath: null,
      imageAlt: null,
      imageSourceUrl: null,
      startDate: "2026-10-24",
      isRecurring: false,
      feedId: null,
      ...overrides,
    };
  }

  it("a curated row keeps its description only when the feed states none", () => {
    const curated = record({
      id: "curated",
      description: "Curated words here.",
    });
    expect(
      overlay(
        record({ id: "feed", description: "The feed's own words." }),
        curated,
      ).description,
    ).toBe("The feed's own words.");
    expect(
      overlay(record({ id: "feed", description: null }), curated).description,
    ).toBe("Curated words here.");
  });

  it("a merged duplicate takes the loser's description when the winner has none", async () => {
    const { records } = await dedupeEvents({
      records: [
        record({ id: "bpo", feedId: "tribe-bpo", description: null }),
        record({
          id: "kleinhans",
          feedId: "tribe-kleinhans",
          description:
            "Associate concertmaster Amy Glidden joins JoAnn Falletta.",
        }),
      ],
      feeds: EVENT_FEEDS,
      curatedIds: new Set(),
      today: "2026-10-23",
      run: null,
    });
    expect(records).toEqual([
      expect.objectContaining({
        id: "bpo",
        description:
          "Associate concertmaster Amy Glidden joins JoAnn Falletta.",
      }),
    ]);
  });

  it("reaches the artifact and the published event", () => {
    const stated = record({
      id: "stated",
      feedId: "tribe-bpo",
      description: "Associate concertmaster Amy Glidden joins JoAnn Falletta.",
    });
    const artifact = EventsArtifactSchema.parse({
      generatedAt: "2026-10-23T12:00:00.000Z",
      records: [stated],
    });
    const published = PublishedEventSchema.parse(
      normalizeEventRecord(artifact.records[0]!, "2026-10-23T12:00:00.000Z"),
    );
    expect(published.description).toBe(stated.description);
  });
});
