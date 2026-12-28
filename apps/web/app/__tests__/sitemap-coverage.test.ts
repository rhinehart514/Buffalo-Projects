import "@/test/pinJobsSnapshotClock";

import { readdirSync } from "node:fs";
import path from "node:path";

import type { Metadata } from "next";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { GET as getAgentsGuide } from "../agents.md/route";
import { GET as getLlmsText } from "../llms.txt/route";
import sitemap from "../sitemap";

import type { PublicPageDescriptor } from "@/lib/publicPages";
import { agentPageLinks, llmsPageLinks } from "@/lib/publicPages";
import { pinClockToJobsSnapshot } from "@/test/jobsSnapshotClock";

pinClockToJobsSnapshot();

const APP = path.resolve(__dirname, "..");

/**
 * Families this test can't settle from the sample and a page's fixed
 * metadata, with why each is absent from the sample's sitemap.
 */
const ANSWERED_FAMILIES = new Map([
  ["/organizations/[slug]", "organizationPublicPages reads the store"],
  ["/events/holidays/[theme]", "listed while the holiday has enough events"],
  ["/developers/[name]", "noindex, trying one capability"],
  ["/events/week/[start]", "noindex, a view of /events"],
  ["/data/filings", "not found until PUBLIC_RECORDS_NAMED_OPEN is set"],
  ["/sell", "not found until FIRST_SALE_OPEN is set"],
  ["/organizations/[slug]/claim", "noindex, a form"],
  ["/organizations/[slug]/corrections", "noindex, a form"],
  ["/new/[[...path]]", "noindex, and not found until WHOLE_APP_OPEN is set"],
  ["/s/[token]", "noindex, a private link"],
]);

function files(dir: string, name: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory()
      ? files(full, name)
      : entry.name === name
        ? [full]
        : [];
  });
}

/** "app/(public)/about/page.tsx" answers "/about". */
function routeOf(file: string): string {
  const parts = path
    .relative(APP, path.dirname(file))
    .split(path.sep)
    .filter((part) => part !== "" && !part.startsWith("("));
  return `/${parts.join("/")}`;
}

const metadataModule = z.object({
  metadata: z.custom<Metadata>().optional(),
  generateMetadata: z
    .custom<
      (props: { searchParams: Promise<object> }) => Promise<Metadata>
    >((value) => value instanceof Function)
    .optional(),
});

async function metadataOf(file: string): Promise<Metadata | undefined> {
  const { metadata, generateMetadata } = metadataModule.parse(
    await import(file),
  );
  return (
    metadata ??
    (await generateMetadata?.({ searchParams: Promise.resolve({}) }))
  );
}

function asksNotToBeIndexed(metadata: Metadata | undefined): boolean {
  const robots = metadata?.robots;
  return robots instanceof Object && robots.index === false;
}

const layouts = files(APP, "layout.tsx").filter(
  (file) => path.dirname(file) !== APP,
);

/** The page's own robots rule wins over a layout's. */
async function isNoindex(page: string, metadata?: Metadata): Promise<boolean> {
  if (metadata?.robots) {
    return asksNotToBeIndexed(metadata);
  }
  const above = layouts.filter((layout) =>
    page.startsWith(`${path.dirname(layout)}${path.sep}`),
  );
  for (const layout of above) {
    if (asksNotToBeIndexed(await metadataOf(layout))) {
      return true;
    }
  }
  return false;
}

/** The page's own canonical address points at a different page. */
function defersTo(metadata: Metadata | undefined, route: string): boolean {
  const canonical = metadata?.alternates?.canonical;
  return (
    canonical !== undefined &&
    canonical !== null &&
    new URL(String(canonical), "https://buffaloprojects.com").pathname !== route
  );
}

describe("the sitemap covers every page search engines may index", async () => {
  const listed = (await sitemap()).map(({ url }) => new URL(url).pathname);
  const pages = files(APP, "page.tsx").map((file) => ({
    file,
    route: routeOf(file),
  }));
  const fixedRoutes = new Set(
    pages.map(({ route }) => route).filter((route) => !route.includes("[")),
  );
  const isListed = (route: string) => {
    if (!route.includes("[")) {
      return listed.includes(route);
    }
    const pattern = new RegExp(
      `^${route.replaceAll(/\[[^\]]+\]/gu, "[^/]+")}$`,
      "u",
    );
    return listed.some(
      (entry) => pattern.test(entry) && !fixedRoutes.has(entry),
    );
  };

  it("has a place for each page that isn't noindex", async () => {
    const missing: string[] = [];
    for (const { file, route } of pages) {
      if (ANSWERED_FAMILIES.has(route) || isListed(route)) {
        continue;
      }
      // A family that builds its metadata from params has none to read here.
      const metadata = route.includes("[")
        ? metadataModule.parse(await import(file)).metadata
        : await metadataOf(file);
      if (!(await isNoindex(file, metadata)) && !defersTo(metadata, route)) {
        missing.push(route);
      }
    }
    expect(
      missing,
      "Add each to app/sitemap.ts, or give the page `robots: { index: false }`.",
    ).toEqual([]);
  }, 60_000);

  it("gives every page descriptor its place in the sitemap, llms.txt and agents.md", async () => {
    const llms = await (await getLlmsText()).text();
    const agents = await getAgentsGuide().text();
    const descriptors = await Promise.all(
      files(APP, "publicPage.ts").map(
        async (file) =>
          z
            .object({ publicPage: z.custom<PublicPageDescriptor>().optional() })
            .parse(await import(file)).publicPage,
      ),
    );
    const own = descriptors.filter((page) => page !== undefined);
    expect(own.length).toBeGreaterThan(5);
    for (const page of own) {
      expect(listed).toContain(page.path);
      expect(llms).toContain(llmsPageLinks([page]));
      expect(agents).toContain(agentPageLinks([page]));
    }
  });
});
