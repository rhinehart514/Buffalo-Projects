// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  documentUrl,
  extractDocument,
  type SourceDocument,
} from "../integrations";

const source = (body: string, contentType = "text/html"): SourceDocument => ({
  url: "https://example.org/region/",
  body,
  contentType,
  observedAt: "2026-11-04T12:00:00Z",
});

describe("regional source mechanism extraction", () => {
  it("retains unexpected schema types and publisher-backed relationships without classifying them as opportunities", () => {
    const result = extractDocument(
      source(
        `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": [{ "@type": "ResearchProject", "@id": "https://example.org/projects/1", name: "Watershed measurements", spatialCoverage: "Erie County, NY", funder: { "@type": "Organization", name: "Regional Foundation", url: "https://foundation.org" } }] })}</script>`,
      ),
    );
    const project = result.records.find((r) => r.type === "ResearchProject");
    expect(project?.title).toBe("Watershed measurements");
    expect(project?.localityText).toContain("Erie County, NY");
    expect(project?.entityHints).toContainEqual(
      expect.objectContaining({
        name: "Regional Foundation",
        url: "https://foundation.org/",
      }),
    );
    expect(result.links.map((l) => l.url)).toContain("https://foundation.org/");
    expect(result.complete).toBe(false);
  });

  it("discovers alternate feeds, WordPress API and external organizations while excluding unsafe URLs", () => {
    const result = extractDocument(
      source(
        `<link rel="alternate" type="application/rss+xml" href="/feed/"><link rel="https://api.w.org/" href="/wp-json/"><a href="https://partner.org/?utm_source=site">Partner</a><a href="javascript:alert(1)">Bad</a><a href="#x">Section</a>`,
      ),
    );
    expect(result.links).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          url: "https://example.org/feed/",
          mechanism: "rss",
        }),
        expect.objectContaining({ url: "https://example.org/wp-json/" }),
        expect.objectContaining({ url: "https://partner.org/" }),
      ]),
    );
    expect(result.links).toHaveLength(3);
  });

  it("reads namespaces in sitemap indexes and recursively exposes child sitemaps", () => {
    const result = extractDocument(
      source(
        `<?xml version="1.0"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>https://example.org/news-sitemap.xml</loc></sitemap></sitemapindex>`,
        "application/xml",
      ),
    );
    expect(result.mechanism).toBe("sitemap");
    expect(result.links).toEqual([
      {
        url: "https://example.org/news-sitemap.xml",
        reason: "sitemap location",
        mechanism: "sitemap",
      },
    ]);
    expect(result.records).toHaveLength(0);
  });

  it("extracts Atom records with stable publisher ids and flags pagination", () => {
    const result = extractDocument(
      source(
        `<feed xmlns="http://www.w3.org/2005/Atom"><link rel="next" href="/feed?p=2"/><entry><id>urn:award:1</id><title>Laboratory award</title><link href="/award/1"/><summary>Published recipient award notice</summary></entry></feed>`,
        "application/atom+xml",
      ),
    );
    expect(result.mechanism).toBe("atom");
    expect(result.complete).toBe(false);
    expect(result.records[0]).toMatchObject({
      externalId: "urn:award:1",
      type: "FeedItem",
      url: "https://example.org/award/1",
      title: "Laboratory award",
    });
    expect(result.records[0].data.summary).toBe(
      "Published recipient award notice",
    );
  });

  it("handles RSS without converting a feed observation to a hiring claim", () => {
    const result = extractDocument(
      source(
        `<rss version="2.0"><channel><item><guid>fund-123</guid><title>Funding announced</title><link>https://example.org/fund</link><description>Award published.</description></item></channel></rss>`,
        "text/xml",
      ),
    );
    expect(result.records).toEqual([
      expect.objectContaining({
        externalId: "fund-123",
        type: "FeedItem",
        data: expect.objectContaining({ description: "Award published." }),
      }),
    ]);
  });

  it("discovers JSON Feed content and next pages", () => {
    const result = extractDocument(
      source(
        JSON.stringify({
          version: "https://jsonfeed.org/version/1.1",
          next_url: "https://example.org/feed/2.json",
          items: [
            {
              id: "A",
              url: "/news/a",
              title: "Program launched",
              content_text: "For WNY residents",
            },
          ],
        }),
        "application/feed+json",
      ),
    );
    expect(result.mechanism).toBe("json-feed");
    expect(result.complete).toBe(false);
    expect(result.records[0]).toMatchObject({
      externalId: "A",
      url: "https://example.org/news/a",
    });
    expect(result.links.some((l) => l.url.endsWith("/feed/2.json"))).toBe(true);
  });

  it("retains generic Socrata catalog resources without a category allowlist", () => {
    const result = extractDocument(
      source(
        JSON.stringify({
          resultSetSize: 900,
          results: [
            {
              resource: {
                id: "abcd-1234",
                name: "Public notices",
                type: "dataset",
                columns_name: ["notice", "district"],
              },
              permalink: "https://data.example.org/d/abcd-1234",
            },
          ],
        }),
        "application/json",
      ),
    );
    expect(result.records[0]).toMatchObject({
      externalId: "abcd-1234",
      title: "Public notices",
      type: "dataset",
      url: "https://data.example.org/d/abcd-1234",
    });
    expect(result.records[0].data.resource).toEqual(
      expect.objectContaining({ columns_name: ["notice", "district"] }),
    );
    expect(result.complete).toBe(false);
  });

  it("retains iCalendar component types beyond events", () => {
    const result = extractDocument(
      source(
        "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VTODO\r\nUID:notice-1\r\nSUMMARY:Public comment deadline\r\nLOCATION:Buffalo NY\r\nURL:https://example.org/comment\r\nEND:VTODO\r\nEND:VCALENDAR\r\n",
        "text/calendar",
      ),
    );
    expect(result.records[0]).toMatchObject({
      externalId: "notice-1",
      type: "VTODO",
      title: "Public comment deadline",
      localityText: expect.stringContaining("Buffalo NY"),
    });
    expect(result.links[0].url).toBe("https://example.org/comment");
  });

  it("grounds regional prose in individual RSS entries rather than the channel title", () => {
    const result = extractDocument(
      source(
        `<rss><channel><title>Buffalo News</title><item><guid>a</guid><title>Regional funding</title><description><![CDATA[<p>A grant for Buffalo water monitoring.</p>]]></description></item><item><guid>b</guid><title>National funding</title><description>A countrywide call for proposals.</description></item></channel></rss>`,
        "text/xml",
      ),
    );
    expect(result.records[0]?.localityText).toContain(
      "Buffalo water monitoring",
    );
    expect(result.records[1]?.localityText).not.toContain("Buffalo");
  });

  it("excludes global page chrome from textual locality evidence", () => {
    const result = extractDocument(
      source(
        `<title>New research</title><header>Buffalo news</header><main><h1>Research program</h1><p>${"A nationwide program supports new research laboratories. ".repeat(3)}</p></main><footer>Buffalo NY</footer>`,
      ),
    );
    expect(result.records[0]?.localityText).toContain("nationwide program");
    expect(result.records[0]?.localityText).not.toContain("Buffalo");
  });

  it("uses HTML article prose for an explicitly stated regional change", () => {
    const result = extractDocument(
      source(
        `<title>Laboratory expansion</title><article><h1>New laboratory</h1><p>${"The laboratory in Buffalo is expanding its water testing program. ".repeat(3)}</p></article>`,
      ),
    );
    expect(result.records[0]?.localityText).toContain("laboratory in Buffalo");
  });

  it("discovers acquisition and metadata endpoints from verified Socrata identifiers", () => {
    const result = extractDocument(
      source(
        JSON.stringify({
          results: [
            {
              resource: {
                id: "abcd-1234",
                name: "Buffalo public notices",
                description: "Published City of Buffalo notices",
                type: "dataset",
              },
              metadata: { domain: "data.buffalony.gov" },
              link: "https://data.buffalony.gov/d/abcd-1234",
            },
          ],
        }),
        "application/json",
      ),
    );
    expect(result.records[0]?.localityText).toContain(
      "City of Buffalo notices",
    );
    expect(result.records[0]?.url).toBe(
      "https://data.buffalony.gov/d/abcd-1234",
    );
    expect(result.links).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          url: "https://data.buffalony.gov/resource/abcd-1234.json?%24limit=100",
          mechanism: "socrata",
        }),
        expect.objectContaining({
          url: "https://data.buffalony.gov/api/views/abcd-1234.json",
        }),
      ]),
    );
  });

  it("discovers subsequent Socrata catalog pages from observed count and offset", () => {
    const result = extractDocument({
      ...source(
        JSON.stringify({
          resultSetSize: 3,
          results: [
            { resource: { id: "aaaa-bbbb", name: "A" } },
            { resource: { id: "cccc-dddd", name: "B" } },
          ],
        }),
        "application/json",
      ),
      url: "https://data.buffalony.gov/api/catalog/v1?domains=data.buffalony.gov&limit=2",
    });
    expect(result.links).toContainEqual(
      expect.objectContaining({
        url: "https://data.buffalony.gov/api/catalog/v1?domains=data.buffalony.gov&limit=2&offset=2",
        reason: "Socrata catalog next page",
      }),
    );
  });

  it("requests source row ids with explicit observed catalog columns rather than unsupported wildcard mixing", () => {
    const result = extractDocument(
      source(
        JSON.stringify({
          results: [
            {
              resource: {
                id: "abcd-1234",
                name: "Dataset",
                columns_field_name: ["name", "status"],
              },
              metadata: { domain: "data.buffalony.gov" },
            },
          ],
        }),
        "application/json",
      ),
    );
    const endpoint = new URL(
      result.links.find((link) => link.mechanism === "socrata")!.url,
    );
    expect(endpoint.searchParams.get("$select")).toBe(":id,name,status");
    const row = extractDocument(
      source(
        JSON.stringify([
          {
            ":id": "row-stable",
            description: "Published work notice",
            status: "Active",
          },
        ]),
        "application/json",
      ),
    ).records[0];
    expect(row?.externalId).toBe("row-stable");
    expect(row?.title).toBe("Published work notice");
  });

  it("retains record-local scalar geography with field paths and never carries it across rows", () => {
    const result = extractDocument(
      source(
        JSON.stringify([
          {
            ":id": "one",
            business_city: "BUFFALO",
            business_state: "NY",
            businessname: "Sample service business",
          },
          { ":id": "two", business_city: "ROCHESTER", business_state: "NY" },
        ]),
        "application/json",
      ),
    );
    expect(result.records[0]?.localityText).toContain(
      "data.business_city: BUFFALO",
    );
    expect(result.records[0]?.localityText).toContain(
      "data.business_state: NY",
    );
    expect(result.records[1]?.localityText).not.toContain("BUFFALO");
    expect(result.records[1]?.localityText).toContain(
      "data.business_city: ROCHESTER",
    );
  });

  it("preserves conflicting state evidence and bounds generic scalar field snippets", () => {
    const result = extractDocument(
      source(
        JSON.stringify([
          {
            license_city: "Buffalo",
            license_state: "TX",
            title: "Published notice",
            arbitrary_note: "x".repeat(1000),
            nested_record: { city: "Buffalo", state: "NY" },
          },
        ]),
        "application/json",
      ),
    );
    const evidence = result.records[0]?.localityText;
    expect(evidence).toContain("data.license_city: Buffalo");
    expect(evidence).toContain("data.license_state: TX");
    expect(evidence).not.toContain("data.nested_record");
    expect(evidence).not.toContain("x".repeat(161));
  });

  it("orders Socrata acquisition by observed recency fields with stable row id tie-breaking", () => {
    const result = extractDocument(
      source(
        JSON.stringify({
          results: [
            {
              resource: {
                id: "abcd-1234",
                name: "Regional records",
                columns_field_name: [
                  "name",
                  "year",
                  "processing_snapshot_date",
                  "updated_at",
                  "fiscal_year",
                ],
              },
              metadata: { domain: "data.buffalony.gov" },
            },
          ],
        }),
        "application/json",
      ),
    );
    const endpoint = new URL(
      result.links.find((link) => link.mechanism === "socrata")!.url,
    );
    expect(endpoint.searchParams.get("$order")).toBe(
      "updated_at DESC,processing_snapshot_date DESC,:id",
    );
    expect(endpoint.searchParams.get("$select")).toBe(
      ":id,name,year,processing_snapshot_date,updated_at,fiscal_year",
    );
  });

  it("discovers full resource pages without claiming their inventory complete and preserves selection and order", () => {
    const doc = {
      ...source(
        JSON.stringify([{ ":id": "a" }, { ":id": "b" }]),
        "application/json",
      ),
      url: "https://data.buffalony.gov/resource/abcd-1234.json?$limit=2&$offset=4&$select=:id,name&$order=year%20DESC,:id",
    };
    const result = extractDocument(doc);
    expect(result.complete).toBe(false);
    const next = new URL(
      result.links.find(
        (link) => link.reason === "JSON resource next bounded page",
      )!.url,
    );
    expect(next.searchParams.get("$offset")).toBe("6");
    expect(next.searchParams.get("$limit")).toBe("2");
    expect(next.searchParams.get("$select")).toBe(":id,name");
    expect(next.searchParams.get("$order")).toBe("year DESC,:id");
    const last = extractDocument({
      ...doc,
      body: JSON.stringify([{ ":id": "c" }]),
    });
    expect(last.complete).toBe(true);
    expect(last.links).toHaveLength(0);
  });

  it("does not guess offset pagination when no explicit positive bounded limit exists", () => {
    for (const suffix of [
      "",
      "?$limit=0",
      "?$limit=garbage",
      "?$limit=1&$offset=-1",
    ]) {
      const result = extractDocument({
        ...source(JSON.stringify([{ id: "a" }]), "application/json"),
        url: `https://example.org/api${suffix}`,
      });
      expect(result.links).toHaveLength(0);
    }
  });

  it("does not construct Socrata endpoints from untrusted domain or dataset syntax", () => {
    const result = extractDocument(
      source(
        JSON.stringify({
          results: [
            {
              resource: { id: "abcd-1234", name: "Dataset" },
              metadata: { domain: "data.example.org/path?x=1" },
            },
            {
              resource: { id: "../../../secret", name: "Dataset" },
              metadata: { domain: "data.example.org" },
            },
          ],
        }),
        "application/json",
      ),
    );
    expect(result.links).toHaveLength(0);
  });

  it("keeps malformed and oversized payloads incomplete", () => {
    expect(
      extractDocument(source('{"broken":', "application/json")).complete,
    ).toBe(false);
    expect(
      extractDocument(source("<rss><broken></rss>", "text/xml")).complete,
    ).toBe(false);
    expect(extractDocument(source("x".repeat(4_000_001))).records).toHaveLength(
      0,
    );
  });

  it("bounds source output rather than silently claiming completeness", () => {
    const result = extractDocument(
      source(
        JSON.stringify(
          Array.from({ length: 550 }, (_, id) => ({
            id,
            title: `Record ${id}`,
          })),
        ),
        "application/json",
      ),
    );
    expect(result.records).toHaveLength(500);
    expect(result.complete).toBe(false);
  });

  it("canonicalizes URL identity while preserving meaningful source parameters", () => {
    expect(
      documentUrl(
        "../news?utm_source=a&page=2#section",
        "https://example.org/region/",
      ),
    ).toBe("https://example.org/news?page=2");
    expect(
      documentUrl("https://user:password@example.org", "https://example.org"),
    ).toBeUndefined();
    expect(
      documentUrl("file:///etc/passwd", "https://example.org"),
    ).toBeUndefined();
  });
});
