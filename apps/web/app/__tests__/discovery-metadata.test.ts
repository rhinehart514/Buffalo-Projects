import "@/test/pinJobsSnapshotClock";

import { Children, isValidElement } from "react";

import { afterEach, describe, expect, it, vi } from "vitest";

import { PUBLIC_FOOTER_LINKS, shellPlaces } from "@/shell/publicNavigation";
import { adminDb } from "@/services/firebaseAdmin";
import { PUBLIC_FACTS } from "@/composition/publicFacts";
import { PUBLIC_JOBS_MACHINE_STATUS } from "@/jobs/publicMetadata";
import { readJobCollections } from "@/jobs/publicIndex";
import { listJobRoles } from "@/queries/jobRoles";
import { listEmployerLocationPages } from "@/queries/employerCareers";

import { GET as getPublicFacts } from "../.well-known/buffalo.json/route";
import { GET as getAgentsGuide } from "../agents.md/route";
import { GET as getLlmsText } from "../llms.txt/route";
import { PUBLIC_MCP_TOOLS } from "@/adapters/mcp/serverCard";
import manifest from "../manifest";
import HomePage from "../(map)/(home)/page";
import PublicMapPageRoute from "../(map)/map/page";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import sitemap from "../sitemap";
import { BUNDLED_JOBS, bundledProjection } from "@/test/publishedReads";

const llmsText = await (await getLlmsText()).text();
// SAFETY: the route serializes its own PUBLIC_FACTS literal, and the assertions
// below fail if any of these fields are missing.
const machineManifest = (await getPublicFacts().json()) as {
  description: string;
  current_status: {
    jobs: string;
    tuesday_nights: string;
    outcomes: string;
    spaces?: string;
    cohorts?: string;
    open_cohort?: string;
  };
  current_actions: {
    events_mcp: string;
    tuesday_nights: string;
    register_interest: string;
    explore_spaces?: string;
    space_469_planning?: string;
  };
  trust_boundaries: string[];
  machine_context: { record_schemas: Record<string, string> };
};

afterEach(() => {
  Reflect.deleteProperty(adminDb, "collection");
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("public discovery metadata", () => {
  it("indexes current public discovery without noindex routes", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt));
    const entries = await sitemap();

    expect(entries.some((entry) => entry.url.endsWith("/events"))).toBe(true);
    expect(entries.some((entry) => entry.url.endsWith("/jobs"))).toBe(true);
    expect(entries.some((entry) => entry.url.endsWith("/tuesdays"))).toBe(true);
    expect(
      entries.find((entry) => entry.url.endsWith("/tuesdays"))?.lastModified,
    ).toBe("2026-12-07");
    expect(
      entries.some((entry) =>
        /\/(?:spaces|cohorts|open-cohort)(?:\/|$)/u.test(
          new URL(entry.url).pathname,
        ),
      ),
    ).toBe(false);
    expect(
      entries.some((entry) => entry.url.endsWith("/jobs/hiring-beta")),
    ).toBe(false);
    expect(
      entries.some((entry) => entry.url.endsWith("/guides/learn-ai-buffalo")),
    ).toBe(true);
    for (const path of [
      "/reports/buffalo-jobs",
      "/reports/buffalo-jobs/2026-08",
      "/reports/buffalo-jobs/2026-09",
    ]) {
      expect(entries.some((entry) => entry.url.endsWith(path))).toBe(true);
    }
    expect(entries.some((entry) => entry.url.includes("buffalo-jobs-"))).toBe(
      false,
    );
    expect(
      entries.some((entry) =>
        entry.url.endsWith("/methodology/jobs-and-events"),
      ),
    ).toBe(true);
    expect(entries.some((entry) => /\/jobs\/[a-z0-9-]+$/.test(entry.url))).toBe(
      true,
    );
    expect(
      entries.some(
        (entry) =>
          /\/jobs\/(employer|location|sector)\/[a-z0-9-]+$/.test(entry.url) &&
          entry.lastModified !== undefined,
      ),
    ).toBe(true);
    const eventEntries = entries.filter((entry) =>
      /\/events\/[a-z0-9-]+$/.test(entry.url),
    );
    expect(eventEntries.length).toBeGreaterThan(0);
    expect(
      eventEntries.every(
        (entry) =>
          entry.lastModified !== undefined &&
          !Number.isNaN(new Date(entry.lastModified).getTime()),
      ),
    ).toBe(true);
    // Role pages are listed only once they have five openings.
    const rolePaths = entries
      .map((entry) => new URL(entry.url).pathname)
      .filter((path) => path.startsWith("/jobs/role/"));
    expect(rolePaths.length).toBeGreaterThan(0);
    expect(rolePaths).toEqual(
      listJobRoles(bundledProjection())
        .filter((role) => role.indexable)
        .map((role) => role.path),
    );
    expect(entries.some((entry) => entry.url.endsWith("/jobs/pay"))).toBe(true);
    // Every WNY town with enough current openings, not a fixed list.
    const locationSlugs = entries
      .map((entry) => /\/jobs\/location\/([a-z0-9-]+)$/.exec(entry.url)?.[1])
      .filter((slug): slug is string => Boolean(slug));
    expect(locationSlugs).toEqual(
      readJobCollections(new Date(), BUNDLED_JOBS).indexableCities.map(
        (collection) => collection.slug,
      ),
    );
    // Each employer's towns with enough openings of their own.
    const employerTowns = entries
      .map(
        (entry) =>
          /\/jobs\/employer\/([a-z0-9-]+\/[a-z0-9-]+)$/.exec(entry.url)?.[1],
      )
      .filter((path): path is string => Boolean(path));
    expect(employerTowns.length).toBeGreaterThan(0);
    expect(employerTowns).toEqual(
      listEmployerLocationPages(bundledProjection())
        .filter((page) => page.indexable)
        .map((page) => `${page.employer}/${page.location}`),
    );
    expect(entries.some((entry) => entry.lastModified !== undefined)).toBe(
      true,
    );
    // No Builder is public, so no profile is listed; the builder door is,
    // since it takes an idea or an address from anyone.
    expect(entries.some((entry) => entry.url.includes("/b/"))).toBe(false);
    expect(entries.some((entry) => entry.url.endsWith("/projects"))).toBe(true);

    // The footer's account slot is the email door when signed out, so no
    // public link points at a private account route, and none belongs in the
    // public discovery sitemap.
    const publicHrefs = [
      ...shellPlaces({ builders: true }),
      ...PUBLIC_FOOTER_LINKS,
    ].map(({ href }) => href);
    const inheritedRoute =
      /^\/(?:app|join|b(?:\/|$)|api(?:\/|$)|mcp(?:\/|$)|targets(?:\/|$)|opportunities(?:\/|$))/;
    expect(publicHrefs.filter((href) => inheritedRoute.test(href))).toEqual([]);
    expect(
      entries.some((entry) => inheritedRoute.test(new URL(entry.url).pathname)),
    ).toBe(false);
    // The public API documentation is a discovery page, not an account route.
    expect(
      entries.some((entry) => new URL(entry.url).pathname === "/developers"),
    ).toBe(true);
  });

  it("lists the builder door and no builder or project pages", async () => {
    const paths = (await sitemap()).map(({ url }) => new URL(url).pathname);
    expect(paths).toContain("/projects");
    expect(paths.some((path) => path.startsWith("/b/"))).toBe(false);
  });

  it("uses the public homepage and current discovery shortcuts", () => {
    const metadata = manifest();

    expect(metadata.start_url).toBe("/");
    expect(metadata.icons?.map((icon) => icon.src)).toEqual([
      "/icons/icon-192.png",
      "/icons/icon-512.png",
      "/icons/icon-1024.png",
    ]);
    expect(metadata.shortcuts?.map((shortcut) => shortcut.url)).toEqual([
      "/events",
      "/jobs",
      "/organizations",
    ]);
    expect(metadata.shortcuts?.map((shortcut) => shortcut.name)).toEqual([
      "Events",
      "Jobs",
      "Organizations",
    ]);
    expect(metadata.description).not.toMatch(/record|MCP/i);
  });

  it("limits the agent guide to current public entry points", async () => {
    const response = getAgentsGuide();
    const body = await response.text();

    expect(body).toContain("https://buffaloprojects.com/events");
    expect(body).toContain("https://buffaloprojects.com/jobs");
    expect(body).not.toContain("https://buffaloprojects.com/jobs/hiring-beta");
    expect(body).toContain("https://buffaloprojects.com/tuesdays");
    expect(body).toContain(
      "https://buffaloprojects.com/reports/buffalo-jobs/2026-09",
    );
    expect(body).toContain("469 Franklin Makerspace");
    expect(body).not.toMatch(/12 people|twice monthly|5–8 PM/i);
    expect(body).not.toMatch(/buffalo-projects-mcp|46 tools|weekly room/i);
    expect(body).not.toMatch(
      /https:\/\/buffaloprojects\.com\/(?:app|api\/mcp|api\/targets|api\/opportunities|b(?:\/|$))/i,
    );
  });

  it("keeps public descriptions honest about the current boundary", async () => {
    const agentsText = await getAgentsGuide().text();
    const machineText = [
      agentsText,
      llmsText,
      machineManifest.description,
      machineManifest.current_status.tuesday_nights,
      ...machineManifest.trust_boundaries,
    ].join(" ");

    expect(machineText).toContain(
      "Buffalo Projects is a Buffalo, New York initiative, started in 2026, to help people build more in Western New York",
    );
    expect(machineText).toContain(
      "public-benefit initiative that keeps releasing useful technology",
    );
    expect(machineText).toContain("source-backed Organization");
    expect(machineText).toContain(
      "Everything Buffalo Projects provides to an individual is free",
    );
    expect(machineText).toContain("469 Franklin Makerspace");
    expect(machineText).toContain("a separate initiative");
    expect(machineText).toContain("every Tuesday, 6–9 pm");
    expect(machineText).not.toMatch(/October 13|October 6/u);
    expect(machineText).toContain(
      "Signed-in builders keep private Projects at /projects",
    );
    expect(machineText).not.toContain("/app/team");
    expect(machineText).not.toContain("/builders");
    for (const tool of PUBLIC_MCP_TOOLS) {
      expect(agentsText).toContain(tool);
      expect(llmsText).toContain(tool);
    }
    expect(machineText).toContain(
      "does not provide autonomous work execution or open-ended project support",
    );
    expect(machineText).not.toMatch(
      /Buffalo Projects at 469|planned first and flagship Space/i,
    );
    expect(machineText).not.toMatch(
      /Tell Buffalo Projects what you are trying to do.*keep going/i,
    );
  });

  it("names Tuesday nights at 469 Franklin without Spaces, Cohorts or ownership claims", async () => {
    const agentsText = await getAgentsGuide().text();
    const manifestText = [
      machineManifest.description,
      machineManifest.current_status.tuesday_nights,
      machineManifest.current_status.outcomes,
      ...machineManifest.trust_boundaries,
    ].join(" ");

    for (const machineText of [agentsText, llmsText, manifestText]) {
      expect(machineText).toContain("Tuesday nights");
      expect(machineText).toContain("469 Franklin Makerspace");
      expect(machineText).toContain("independently operated");
      expect(machineText).not.toMatch(
        /\bSpaces?\b|\bCohorts?\b|canonical identit/u,
      );
      expect(machineText).not.toMatch(
        /Buffalo Projects at 469|flagship Space/i,
      );
    }

    expect(agentsText).toContain("https://buffaloprojects.com/tuesdays");
    expect(llmsText).toContain("https://buffaloprojects.com/tuesdays");
    expect(machineManifest.current_actions.tuesday_nights).toBe(
      "https://buffaloprojects.com/tuesdays",
    );
    expect(machineManifest.current_actions.register_interest).toBe(
      "https://buffaloprojects.com/tuesdays#interest",
    );
    expect(machineManifest.current_actions.explore_spaces).toBeUndefined();
    expect(machineManifest.current_actions.space_469_planning).toBeUndefined();
    expect(machineManifest.current_status.spaces).toBeUndefined();
    expect(machineManifest.current_status.cohorts).toBeUndefined();
  });

  it("keeps public machine freshness tied to the published jobs snapshot", async () => {
    const agentsText = await getAgentsGuide().text();
    expect(agentsText).toContain(PUBLIC_JOBS_MACHINE_STATUS);
    expect(llmsText.replace(/\s+/g, " ")).toContain(PUBLIC_JOBS_MACHINE_STATUS);
    expect(machineManifest.current_status.jobs).toContain(
      PUBLIC_JOBS_MACHINE_STATUS,
    );
    const homepage = await HomePage();
    const jsonLd = Children.toArray(homepage.props.children).flatMap(
      (child) => {
        if (
          !isValidElement<{
            type?: string;
            dangerouslySetInnerHTML?: { __html: string };
          }>(child) ||
          child.type !== "script" ||
          child.props.type !== "application/ld+json"
        ) {
          return [];
        }
        return [
          JSON.parse(child.props.dangerouslySetInnerHTML?.__html ?? "null"),
        ];
      },
    );
    expect(
      jsonLd.flatMap((document) => document["@graph"] ?? []),
    ).toContainEqual(
      expect.objectContaining({
        "@type": "WebPage",
        "@id": "https://buffaloprojects.com/#webpage",
        dateModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
      }),
    );
  });

  it("links the map to job types, the Amherst/Getzville pilot hubs and the events hubs", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt));
    const homepage = await PublicMapPageRoute();
    const browse = Children.toArray(homepage.props.children).flatMap((child) =>
      isValidElement<{
        browseLabel?: string;
        browseLinks?: readonly { href: string; label: string }[];
      }>(child) && child.props.browseLinks
        ? [child.props]
        : [],
    );
    expect(browse).toHaveLength(1);
    expect(browse[0]?.browseLabel).toBe("Browse Buffalo jobs and events");
    const paths = browse[0]!.browseLinks!.map((link) => link.href);
    expect(paths).toEqual(
      expect.arrayContaining([
        "/jobs",
        "/jobs/part-time",
        "/jobs/full-time/amherst",
        "/jobs/full-time/getzville",
        "/events",
        "/events?when=weekend",
      ]),
    );
    expect(
      paths.every(
        (path) =>
          /^\/jobs(?:\/(?:part-time|full-time|remote|no-degree|internships|tech)|\/(?:part-time|full-time)\/(?:amherst|getzville))?$/u.test(
            path,
          ) || /^\/events(?:\/[a-z0-9-]+)*(?:\?when=weekend)?$/u.test(path),
      ),
    ).toBe(true);
  });

  it("points agents at the one public MCP server", () => {
    expect(machineManifest.current_actions.events_mcp).toBe(
      "https://buffaloprojects.com/mcp",
    );
    expect(llmsText).toContain("- [MCP](https://buffaloprojects.com/mcp):");
    expect(llmsText).not.toMatch(/\/api\/(?:jobs|events)\/mcp/u);
    expect(llmsText).toContain(
      "- [Developer documentation](https://buffaloprojects.com/developers):",
    );
  });

  it("follows the llmstxt.org structure", () => {
    const [title, blank, summary] = llmsText.split("\n");
    expect(title).toBe("# Buffalo Projects");
    expect(blank).toBe("");
    expect(summary).toMatch(/^> \S/);
    expect(llmsText).not.toMatch(/^#{3,} /m);

    const sections = llmsText.split(/^## /m).slice(1);
    expect(sections.length).toBeGreaterThan(0);
    for (const section of sections) {
      const [, ...lines] = section.trimEnd().split("\n");
      for (const line of lines.filter(Boolean)) {
        expect(line).toMatch(/^- \[[^\]]+\]\(https:\/\/[^)\s{}]+\)(?:: .+)?$/);
      }
    }
    expect(sections.at(-1)).toMatch(/^Optional\n/);
  });

  it("states the same facts in the manifest, the agent guide and llms.txt", async () => {
    const agentsText = await getAgentsGuide().text();
    const manifestText = await getPublicFacts().text();
    const { benefit, free, tuesday } = PUBLIC_FACTS;
    const facts = [
      benefit,
      free,
      ...Object.values(tuesday).filter((fact) => fact !== tuesday.noClaims),
    ];
    for (const file of [agentsText, manifestText, llmsText]) {
      for (const fact of facts) {
        expect(file).toContain(fact);
      }
    }
  });

  it("points agents at every published record schema", () => {
    expect(machineManifest.machine_context.record_schemas).toEqual({
      event: "https://buffaloprojects.com/schemas/event.json",
      job: "https://buffaloprojects.com/schemas/job.json",
    });
    expect(llmsText).toContain(
      "- [event record JSON Schema](https://buffaloprojects.com/schemas/event.json):",
    );
    expect(llmsText).toContain(
      "- [job record JSON Schema](https://buffaloprojects.com/schemas/job.json):",
    );
  });
});
