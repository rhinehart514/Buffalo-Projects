import { describe, expect, it } from "vitest";

import type { ExtractedRecord } from "./integrations";
import { canonicalUrl, resolveRecord, stableHash } from "./graph";

const source = "https://example.org/feed";
const record: ExtractedRecord = {
  externalId: "1",
  type: "UnexpectedActivity",
  url: "https://example.org/activities/1",
  title: "New research facility",
  data: {
    name: "New research facility",
    location: { address: { addressLocality: "Buffalo", addressRegion: "NY" } },
  },
};
const region = ["Buffalo", "Western New York", "WNY"];

describe("regional discovery evidence graph", () => {
  it("canonicalizes tracking variants but preserves identity parameters and protocols", () => {
    expect(canonicalUrl("/activity/1/?utm_source=x&b=2&a=1#top", source)).toBe(
      "https://example.org/activity/1?a=1&b=2",
    );
    expect(canonicalUrl("https://EXAMPLE.org:443/")).toBe(
      "https://example.org/",
    );
    expect(canonicalUrl("javascript:alert(1)")).toBeNull();
    expect(canonicalUrl("https://user:secret@example.org/")).toBeNull();
    expect(canonicalUrl("https://example.org?a=2")).not.toBe(
      canonicalUrl("https://example.org?a=1"),
    );
  });

  it("hashes key order consistently while detecting actual source changes", () => {
    expect(stableHash({ a: 1, b: { c: 2, d: 3 } })).toBe(
      stableHash({ b: { d: 3, c: 2 }, a: 1 }),
    );
    expect(stableHash([1, 2])).not.toBe(stableHash([2, 1]));
    const original = resolveRecord(record, source, region);
    const changed = resolveRecord(
      { ...record, data: { ...record.data, investment: 5000 } },
      source,
      region,
    );
    expect(changed.id).toBe(original.id);
    expect(changed.hash).not.toBe(original.hash);
  });

  it("deduplicates syndicated canonical URLs but distinguishes source-local IDs", () => {
    expect(resolveRecord(record, "https://another.org/feed", region).id).toBe(
      resolveRecord(record, source, region).id,
    );
    const a = resolveRecord(
      { ...record, url: source, externalId: "1" },
      source,
      region,
    );
    const b = resolveRecord(
      { ...record, url: source, externalId: "2" },
      source,
      region,
    );
    expect(a.id).not.toBe(b.id);
  });

  it("joins explicit document URLs across feed and direct page observations while preserving named fragments", () => {
    const article = "https://publisher.example/news/1";
    const feed = resolveRecord(
      { ...record, externalId: article, url: article, type: "Article" },
      source,
      region,
    );
    const page = resolveRecord(
      { ...record, externalId: article, url: article, type: "WebPage" },
      article,
      region,
    );
    const jsonld = resolveRecord(
      {
        ...record,
        externalId: `${article}?utm_source=x`,
        url: article,
        type: "Article",
      },
      article,
      region,
    );
    const organization = resolveRecord(
      {
        ...record,
        externalId: `${article}#organization`,
        url: article,
        type: "Organization",
      },
      article,
      region,
    );
    expect(page.id).toBe(feed.id);
    expect(jsonld.id).toBe(feed.id);
    expect(organization.id).not.toBe(feed.id);
    const noUrlId = resolveRecord(
      { ...record, externalId: "record-123", url: article },
      article,
      region,
    );
    expect(noUrlId.id).not.toBe(feed.id);
  });

  it("deduplicates reliable Socrata row IDs across pagination, projection and filter queries", () => {
    const resource = "https://data.example.org/resource/abcd-1234.json";
    const first = `${resource}?$limit=100&$offset=0&$select=:id,*`;
    const next = `${resource}?$offset=100&$limit=50&$order=:id&$where=city='Buffalo'`;
    const row = {
      ...record,
      externalId: "row-123",
      data: { ":id": "row-123", city: "Buffalo", amount: 123 },
    };
    const a = resolveRecord({ ...row, url: first }, first, region);
    const b = resolveRecord({ ...row, url: next }, next, region);
    expect(a.id).toBe(b.id);
    expect(a.hash).toBe(b.hash);
    expect(a.canonicalUrl).not.toBe(b.canonicalUrl);
    expect(
      resolveRecord(
        {
          ...row,
          externalId: "row-456",
          data: { ...row.data, ":id": "row-456" },
          url: next,
        },
        next,
        region,
      ).id,
    ).not.toBe(a.id);
    expect(
      resolveRecord(
        { ...row, url: first.replace("abcd-1234", "efgh-5678") },
        first.replace("abcd-1234", "efgh-5678"),
        region,
      ).id,
    ).not.toBe(a.id);
    expect(
      resolveRecord(
        { ...row, data: { ...row.data, amount: 124 }, url: next },
        next,
        region,
      ).hash,
    ).not.toBe(a.hash);
  });

  it("does not normalize generic queries or unverified row identifiers as Socrata identities", () => {
    const first = "https://data.example.org/resource/abcd-1234.json?$offset=0";
    const second =
      "https://data.example.org/resource/abcd-1234.json?$offset=100";
    const row = {
      ...record,
      externalId: "same-label",
      data: { id: "same-label" },
    };
    expect(resolveRecord({ ...row, url: first }, first, region).id).not.toBe(
      resolveRecord({ ...row, url: second }, second, region).id,
    );
    const generic = "https://example.org/data.json";
    const genericRow = {
      ...record,
      externalId: "row-123",
      data: { ":id": "row-123" },
    };
    expect(
      resolveRecord(
        { ...genericRow, url: `${generic}?$offset=0` },
        `${generic}?$offset=0`,
        region,
      ).id,
    ).not.toBe(
      resolveRecord(
        { ...genericRow, url: `${generic}?$offset=100` },
        `${generic}?$offset=100`,
        region,
      ).id,
    );
    expect(
      canonicalUrl(
        "https://data.example.org/api/views/abcd-1234.json#metadata",
      ),
    ).toBe("https://data.example.org/api/views/abcd-1234.json");
  });

  it("requires activity locality evidence rather than source URL or organizer address", () => {
    const local = resolveRecord(record, source, region);
    expect(local.inRegion).toBe(true);
    expect(local.localityEvidence).toContain(
      "data.location.address: Buffalo, NY",
    );
    const unrelated = {
      ...record,
      data: {
        organizer: { name: "Buffalo host", address: "Buffalo, NY" },
        location: "Chicago, IL",
      },
    };
    expect(
      resolveRecord(unrelated, "https://buffalo.example.org/", region).inRegion,
    ).toBe(false);
    expect(
      resolveRecord(
        { ...record, data: { location: "Buffaloville" } },
        source,
        region,
      ).inRegion,
    ).toBe(false);
  });

  it("rejects ambiguous WNY names when structured activity geography explicitly contradicts New York or the US", () => {
    for (const location of [
      {
        address: {
          addressLocality: "Buffalo",
          addressRegion: "TX",
          addressCountry: "US",
        },
      },
      {
        address: {
          addressLocality: "Hamburg",
          addressCountry: { name: "Germany" },
        },
      },
      {
        address: {
          addressLocality: "Erie County",
          addressRegion: "Pennsylvania",
        },
      },
    ]) {
      const result = resolveRecord(
        {
          ...record,
          localityText: "Buffalo Hamburg Erie County",
          data: { location },
        },
        source,
        [...region, "Hamburg", "Erie County"],
      );
      expect(result.inRegion).toBe(false);
      expect(
        result.localityEvidence.some((evidence) =>
          evidence.startsWith("conflict:"),
        ),
      ).toBe(true);
    }
    expect(
      resolveRecord(
        {
          ...record,
          localityText: "Buffalo",
          data: { business_city: "Buffalo", business_state: "TX" },
        },
        source,
        region,
      ).inRegion,
    ).toBe(false);
    expect(
      resolveRecord(
        {
          ...record,
          localityText: "Buffalo",
          data: {
            jobLocation: {
              address: {
                addressLocality: "Buffalo",
                addressRegion: "NY",
                addressCountry: "USA",
              },
            },
            publisher: { address: { addressRegion: "PA" } },
          },
        },
        source,
        region,
      ).inRegion,
    ).toBe(true);
    // Generic state often means workflow state; unknown values are not geography.
    expect(
      resolveRecord(
        { ...record, data: { ...record.data, state: "active" } },
        source,
        region,
      ).inRegion,
    ).toBe(true);
    // A Texas geography must not inherit WNY's state constraint.
    expect(
      resolveRecord(
        {
          ...record,
          data: {
            location: {
              address: { addressLocality: "Austin", addressRegion: "TX" },
            },
          },
        },
        source,
        ["Austin"],
      ).inRegion,
    ).toBe(true);
  });

  it("never joins names alone and joins exact canonical URL identities", () => {
    const a = resolveRecord(
      { ...record, data: { organizer: { name: "Acme" } } },
      source,
      region,
    );
    expect(a.entities).toEqual([]);
    const b = resolveRecord(
      {
        ...record,
        data: {
          organizer: {
            name: "Acme",
            url: "https://acme.example/?utm_source=a",
          },
        },
      },
      source,
      region,
    );
    const c = resolveRecord(
      {
        ...record,
        data: { publisher: { name: "Acme Inc", url: "https://acme.example/" } },
      },
      source,
      region,
    );
    expect(b.entities[0]?.id).toBe(c.entities[0]?.id);
    expect(b.relationships[0]).toMatchObject({
      subject: b.id,
      predicate: "organizer",
      status: "verified",
      evidencePath: "data.organizer",
    });
  });

  it("scopes local identifiers and matches exact name plus address", () => {
    const input = {
      ...record,
      data: { recipient: { name: "Acme", identifier: "123" } },
    };
    expect(resolveRecord(input, source, region).entities[0]?.id).not.toBe(
      resolveRecord(input, "https://other.org/feed", region).entities[0]?.id,
    );
    const address = {
      ...record,
      data: { recipient: { name: "ACME", address: "1 Main St, Buffalo, NY" } },
    };
    const same = {
      ...record,
      data: { recipient: { name: "acme", address: "1 Main St, Buffalo, NY" } },
    };
    expect(resolveRecord(address, source, region).entities[0]?.id).toBe(
      resolveRecord(same, source, region).entities[0]?.id,
    );
    expect(resolveRecord(address, source, region).entities[0]?.basis).toBe(
      "name-address",
    );
  });

  it("keeps unexpected source-declared relationship types without fabricated edges", () => {
    const result = resolveRecord(
      {
        ...record,
        data: {
          researchPartner: { name: "Lab", url: "https://lab.example/" },
          sponsor: {
            name: "Company",
            url: "https://company.example/",
            parentOrganization: {
              name: "Parent",
              url: "https://parent.example/",
            },
          },
          image: { url: "https://example.org/image.png" },
        },
      },
      source,
      region,
    );
    expect(result.entities).toHaveLength(3);
    expect(result.relationships.map((edge) => edge.predicate)).toEqual([
      "researchPartner",
      "sponsor",
      "parentOrganization",
    ]);
    expect(
      result.relationships.every((edge) => edge.status === "verified"),
    ).toBe(true);
    expect(
      result.relationships.find(
        (edge) => edge.predicate === "parentOrganization",
      )?.evidencePath,
    ).toBe("data.sponsor.parentOrganization");
  });

  it("preserves unresolved intermediate relationship paths instead of inventing a direct affiliation", () => {
    const result = resolveRecord(
      {
        ...record,
        data: {
          organizer: {
            name: "Name only",
            parentOrganization: { url: "https://parent.example/" },
          },
        },
      },
      source,
      region,
    );
    expect(result.relationships[0]).toMatchObject({
      subject: result.id,
      predicate: "organizer.parentOrganization",
      evidencePath: "data.organizer.parentOrganization",
    });
  });

  it("excludes person profiles and their nested affiliation graph", () => {
    const result = resolveRecord(
      {
        ...record,
        data: {
          author: {
            "@type": ["https://schema.org/Person"],
            name: "Jane",
            url: "https://example.org/jane",
            worksFor: { url: "https://company.example/" },
          },
        },
      },
      source,
      region,
    );
    expect(result.entities).toEqual([]);
    expect(result.relationships).toEqual([]);
  });
});
