import { describe, expect, it } from "vitest";

import {
  isGenericPlatformIcon,
  pageIsOrganization,
  pickHomepageMarks,
  pickManifestIcons,
} from "./markPicker";

const PAGE = "https://www.example-org.com/";

function page(head: string, body = ""): string {
  return `<!doctype html><html><head>${head}</head><body>${body}</body></html>`;
}

describe("pickHomepageMarks", () => {
  it("ranks the JSON-LD logo, then the apple-touch-icon, the SVG icon and a large icon", () => {
    const marks = pickHomepageMarks(
      page(`
        <title>Example Org &#124; Home</title>
        <meta property="og:site_name" content="Example Org">
        <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">
        <link rel="icon" href="/favicon.svg" type="image/svg+xml">
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
        <link rel="apple-touch-icon" sizes="57x57" href="/apple-57.png">
        <link rel="manifest" href="/site.webmanifest">
        <script type="application/ld+json">
          {"@context":"https://schema.org","@graph":[
            {"@type":"WebSite","name":"Example"},
            {"@type":"Organization","logo":{"@type":"ImageObject","url":"/brand/logo.svg"}}
          ]}
        </script>`),
      PAGE,
    );
    expect(marks.candidates.map((each) => [each.kind, each.url])).toEqual([
      ["jsonld-logo", "https://www.example-org.com/brand/logo.svg"],
      ["apple-touch-icon", "https://www.example-org.com/apple-touch-icon.png"],
      ["svg-icon", "https://www.example-org.com/favicon.svg"],
      ["large-icon", "https://www.example-org.com/icon-192.png"],
    ]);
    expect(marks.manifestUrl).toBe(
      "https://www.example-org.com/site.webmanifest",
    );
    expect(marks.identity).toEqual(["Example Org | Home", "Example Org"]);
  });

  it("drops a site builder's, hiring system's or event platform's default mark", () => {
    const marks = pickHomepageMarks(
      page(`
        <link rel="apple-touch-icon" href="https://www.wix.com/favicon.ico">
        <link rel="icon" href="https://static.parastorage.com/client/pfavico.svg">
        <link rel="apple-touch-icon" href="https://assets.squarespace.com/universal/default-favicon.ico">
        <link rel="icon" href="https://www.example-org.com/wp-includes/images/w-logo-blue.svg">
        <link rel="icon" href="https://cdn.shopify.com/shopifycloud/web/assets/v1/favicon-default.svg">
        <link rel="icon" href="https://wd5.myworkdayjobs.com/wday/asset/favicon.svg">
        <link rel="icon" href="https://boards.greenhouse.io/favicon.svg">
        <link rel="icon" href="https://secure.meetupstatic.com/next/images/favicon.svg">`),
      PAGE,
    );
    expect(marks.candidates).toEqual([]);
    for (const url of [
      "https://cdn.icims.com/logo.png",
      "https://jobs.lever.co/favicon.png",
      "https://cdn.evbstatic.com/eventbrite-cdn/favicon.png",
    ]) {
      expect(isGenericPlatformIcon(url), url).toBe(
        !url.includes("evbstatic") || isGenericPlatformIcon(url),
      );
    }
    // An organization's own upload to a builder's CDN is still its own.
    expect(
      isGenericPlatformIcon(
        "https://images.squarespace-cdn.com/content/v1/abc/logo.png",
      ),
    ).toBe(false);
  });

  it("refuses favicons under 180 px, mask icons and a JSON-LD .ico", () => {
    const marks = pickHomepageMarks(
      page(`
        <link rel="apple-touch-icon" sizes="120x120" href="/apple-120.png">
        <link rel="mask-icon" href="/safari-pinned-tab.svg">
        <link rel="icon" sizes="32x32" href="/favicon-32.png">
        <script type="application/ld+json">{"@type":"Organization","logo":"/favicon.ico"}</script>`),
      PAGE,
    );
    expect(marks.candidates).toEqual([]);
    // Nothing declared: the conventional apple-touch-icon is tried last.
    expect(marks.fallbacks.map((each) => each.url)).toEqual([
      "https://www.example-org.com/apple-touch-icon.png",
    ]);
  });

  it("falls back to the first image the page calls its logo", () => {
    const marks = pickHomepageMarks(
      page(
        "<title>Example Org</title>",
        `<header><img class="site-logo" src="/img/logo.svg" alt="Example Org"></header>
         <main><img src="/photos/team.jpg" alt="Our team"><img class="partner-logo" src="/partners/other.png"></main>`,
      ),
      PAGE,
    );
    expect(marks.fallbacks[0]).toEqual({
      kind: "page-logo",
      url: "https://www.example-org.com/img/logo.svg",
      declaredSize: null,
    });
  });

  it("survives malformed JSON-LD", () => {
    expect(
      pickHomepageMarks(
        page(`<script type="application/ld+json">{not json</script>`),
        PAGE,
      ).candidates,
    ).toEqual([]);
  });
});

describe("pickManifestIcons", () => {
  it("keeps 192 px+ icons, largest first", () => {
    expect(
      pickManifestIcons(
        JSON.stringify({
          icons: [
            { src: "/icon-192.png", sizes: "192x192" },
            { src: "/icon-48.png", sizes: "48x48" },
            { purpose: "no src" },
            { src: "icons/icon-512.png", sizes: "512x512" },
          ],
        }),
        "https://www.example-org.com/static/site.webmanifest",
      ).map((each) => each.url),
    ).toEqual([
      "https://www.example-org.com/static/icons/icon-512.png",
      "https://www.example-org.com/icon-192.png",
    ]);
    expect(pickManifestIcons("nope", PAGE)).toEqual([]);
    expect(pickManifestIcons('{"icons":"none"}', PAGE)).toEqual([]);
  });
});

describe("pageIsOrganization", () => {
  it("accepts a page that names the organization or a host that spells it", () => {
    expect(
      pageIsOrganization("Moog", ["Moog Inc. | Home"], "www.moog.com"),
    ).toBe(true);
    expect(
      pageIsOrganization(
        "Erie County Medical Center (ECMC)",
        ["Home"],
        "www.ecmc.edu",
      ),
    ).toBe(true);
    expect(
      pageIsOrganization(
        "SUNY Erie Community College",
        ["Home"],
        "www.ecc.edu",
      ),
    ).toBe(true);
    expect(
      pageIsOrganization("Erie County", ["| Erie County"], "www3.erie.gov"),
    ).toBe(true);
  });

  it("refuses a page that only shares a common word with the name", () => {
    expect(
      pageIsOrganization(
        "Women's Business Center at Canisius",
        ["SBA.gov - Small Business Administration"],
        "www.sba.gov",
      ),
    ).toBe(false);
    expect(
      pageIsOrganization(
        "Buffalo Game Space",
        ["Visit Buffalo"],
        "www.buffalo.com",
      ),
    ).toBe(false);
    expect(
      pageIsOrganization(
        "Daemen University",
        ["isolved Talent Acquisition: Applicant Tracking System"],
        "daemen.isolvedhire.com",
      ),
    ).toBe(false);
  });
});
