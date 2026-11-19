import "@/test/pinJobsSnapshotClock";

import { Children, isValidElement } from "react";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  PUBLIC_FOOTER_LINKS,
  PUBLIC_UTILITY_LINKS,
} from "@/components/public/publicNavigation";
import * as builderDirectory from "@/composition/publicBuilderDirectory";
import { adminDb } from "@/services/firebaseAdmin";
import { createFirestoreFixture } from "@/test/firestoreFixture";
import { PUBLIC_JOBS_MACHINE_STATUS } from "@/jobs/publicMetadata";
import { readJobCollections } from "@/jobs/publicIndex";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { listJobRoles } from "@/queries/jobRoles";
import { listEmployerLocationPages } from "@/queries/employerCareers";

import { GET as getPublicFacts } from "../.well-known/buffalo.json/route";
import { GET as getAgentsGuide } from "../agents.md/route";
import { GET as getLlmsText } from "../llms.txt/route";
import manifest from "../manifest";
import PublicMapLandingPage from "../(map)/page";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import sitemap from "../sitemap";

const llmsText = await getLlmsText().text();
// SAFETY: the route serializes its own PUBLIC_FACTS literal, and the assertions
// below fail if any of these fields are missing.
const machineManifest = (await getPublicFacts().json()) as {
  description: string;
  current_status: {
    jobs: string;
    open_cohort: string;
    outcomes: string;
    spaces: string;
  };
  current_actions: {
    events_mcp: string;
    explore_spaces: string;
    space_469_planning: string;
    planned_flagship_space?: string;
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
    expect(entries.some((entry) => entry.url.endsWith("/open-cohort"))).toBe(
      true,
    );
    expect(entries.some((entry) => entry.url.endsWith("/spaces"))).toBe(true);
    expect(
      entries.some((entry) => entry.url.endsWith("/spaces/469-franklin")),
    ).toBe(false);
    expect(
      entries.find((entry) => entry.url.endsWith("/open-cohort"))?.lastModified,
    ).toBe("2026-10-14");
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
      listJobRoles(getBuffaloNowProjection())
        .filter((role) => role.indexable)
        .map((role) => role.path),
    );
    expect(entries.some((entry) => entry.url.endsWith("/jobs/pay"))).toBe(true);
    // Every WNY town with enough current openings, not a fixed list.
    const locationSlugs = entries
      .map((entry) => /\/jobs\/location\/([a-z0-9-]+)$/.exec(entry.url)?.[1])
      .filter((slug): slug is string => Boolean(slug));
    expect(locationSlugs).toEqual(
      readJobCollections().indexableCities.map((collection) => collection.slug),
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
      listEmployerLocationPages(getBuffaloNowProjection())
        .filter((page) => page.indexable)
        .map((page) => `${page.employer}/${page.location}`),
    );
    expect(entries.some((entry) => entry.lastModified !== undefined)).toBe(
      true,
    );
    // No Builder has opted in under this fixture, so no profile or empty
    // directory page is listed.
    expect(entries.some((entry) => entry.url.includes("/b/"))).toBe(false);
    expect(entries.some((entry) => entry.url.endsWith("/builders"))).toBe(
      false,
    );

    // The footer's account slot is the email door when signed out, so no
    // public link points at a private account route, and none belongs in the
    // public discovery sitemap.
    const publicHrefs = [...PUBLIC_UTILITY_LINKS, ...PUBLIC_FOOTER_LINKS].map(
      ({ href }) => href,
    );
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

  it("lists only the Builder records the directory publishes", async () => {
    const listing = vi
      .spyOn(builderDirectory, "listPublicBuilderDirectory")
      .mockResolvedValue([
        {
          handle: "mara",
          name: "Mara",
          oneLiner: null,
          track: "builder",
          tags: [],
          avatarUrl: null,
          mode: "solo",
          projects: [],
          visibleProjectCount: 1,
          publicWorkEntryCount: 0,
          proofVisibility: {
            handle: "mara",
            name: "Mara",
            projectCount: 1,
            updateCount: 0,
            vouchCount: 0,
            readinessLabel: "",
            featuredReason: "",
          },
          lastActiveAt: new Date("2026-10-10T00:00:00Z"),
        },
      ]);
    const entries = await sitemap();
    expect(listing).toHaveBeenCalled();
    const builderPaths = entries
      .map(({ url }) => new URL(url).pathname)
      .filter((path) => path === "/builders" || path.startsWith("/b/"));
    expect(builderPaths).toEqual(["/builders", "/b/mara"]);
    expect(
      entries.find(({ url }) => url.endsWith("/b/mara"))?.lastModified,
    ).toBe("2026-10-10T00:00:00.000Z");
  });

  it("keeps the sitemap when the Builder directory read fails", async () => {
    vi.spyOn(builderDirectory, "listPublicBuilderDirectory").mockRejectedValue(
      new Error("down"),
    );
    const entries = await sitemap();
    expect(entries.some((entry) => entry.url.endsWith("/jobs"))).toBe(true);
    expect(entries.some((entry) => entry.url.includes("/b/"))).toBe(false);
  });

  it("discovers only published cohort URLs and avoids duplicate static pages", async () => {
    const fixture = createFirestoreFixture();
    const records = [
      {
        id: "founders",
        slug: "founders",
        visibility: "public-summary",
        lifecycle: "active",
      },
      {
        id: "private",
        slug: "private",
        visibility: "private",
        lifecycle: "active",
      },
      {
        id: "closed",
        slug: "closed",
        visibility: "public-summary",
        lifecycle: "closed",
      },
      {
        id: "unpublished",
        slug: null,
        visibility: "public-summary",
        lifecycle: "active",
      },
      {
        id: "flagship",
        slug: "october-13",
        visibility: "public-summary",
        lifecycle: "active",
      },
    ];
    for (const record of records) {
      fixture.seed(`cohortsV2/${record.id}`, {
        schemaVersion: 1,
        ...record,
        name: `${record.id} cohort`,
        convenerOrganizationId: null,
        purpose: "Build together",
        cadence: null,
        nextMeeting: null,
        acceptedSpaceIds: [],
        createdAt: "2026-09-25T12:00:00.000Z",
        updatedAt: "2026-09-25T12:00:00.000Z",
        revision: 1,
      });
    }
    Object.defineProperty(adminDb, "collection", {
      configurable: true,
      value: fixture.db.collection.bind(fixture.db),
    });
    const entries = await sitemap();
    const cohortPaths = entries
      .map(({ url }) => new URL(url).pathname)
      .filter((path) => path.startsWith("/cohorts/"));
    expect(cohortPaths.sort()).toEqual([
      "/cohorts/founders",
      "/cohorts/october-13",
      "/cohorts/october-13/why",
    ]);
    const dynamicEntry = entries.find(({ url }) =>
      url.endsWith("/cohorts/founders"),
    );
    // A generated projection timestamp is not a content modification date.
    expect(dynamicEntry?.lastModified).toBeUndefined();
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
      "/spaces",
    ]);
    expect(metadata.shortcuts?.map((shortcut) => shortcut.name)).toEqual([
      "Events",
      "Jobs",
      "Spaces",
    ]);
    expect(metadata.description).not.toMatch(/record|MCP/i);
  });

  it("limits the agent guide to current public entry points", async () => {
    const response = getAgentsGuide();
    const body = await response.text();

    expect(body).toContain("https://buffaloprojects.com/events");
    expect(body).toContain("https://buffaloprojects.com/jobs");
    expect(body).not.toContain("https://buffaloprojects.com/jobs/hiring-beta");
    expect(body).toContain("https://buffaloprojects.com/open-cohort");
    expect(body).toContain(
      "https://buffaloprojects.com/reports/buffalo-jobs/2026-09",
    );
    expect(body).toContain("no Cohort has published a public summary");
    expect(body).toContain("free, in-person cohorts");
    expect(body).not.toContain("No cohort is active");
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
      machineManifest.current_status.open_cohort,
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
      "Signed-in people can develop private Projects",
    );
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

  it("describes planned Spaces consistently without claiming operation or outcomes", async () => {
    const agentsText = await getAgentsGuide().text();
    const manifestText = [
      machineManifest.description,
      machineManifest.current_status.spaces,
      machineManifest.current_status.open_cohort,
      machineManifest.current_status.outcomes,
      ...machineManifest.trust_boundaries,
    ].join(" ");

    for (const machineText of [agentsText, llmsText, manifestText]) {
      expect(machineText).toContain("Spaces");
      expect(machineText).toContain("469 Franklin Makerspace");
      expect(machineText).toContain("separate initiative");
      expect(machineText).toContain("independently owned and operated");
      expect(machineText).toContain(
        "initial flagship Space for Buffalo Projects",
      );
      expect(machineText).toContain(
        "No operator-approved active Space is currently published",
      );
      expect(machineText).toMatch(/Events remain source-neutral/i);
      expect(machineText).not.toMatch(
        /\b(?:an|the) active Space\b|recurring Sessions/i,
      );
      expect(machineText).not.toMatch(
        /Buffalo Projects at 469|planned first and flagship Space/i,
      );
    }

    expect(agentsText).toMatch(/technology and (?:other )?Capability/i);
    expect(llmsText).toMatch(/technology and (?:other )?Capability/i);
    expect(machineManifest.description).toMatch(/technology/i);
    expect(agentsText).toContain("no Session is active");
    expect(llmsText).toContain("no Session is active");

    expect(agentsText).toContain("https://buffaloprojects.com/spaces");
    expect(llmsText).toContain(
      "https://buffaloprojects.com/spaces/469-franklin",
    );
    expect(machineManifest.current_actions.explore_spaces).toBe(
      "https://buffaloprojects.com/spaces",
    );
    expect(machineManifest.current_actions.space_469_planning).toBe(
      "https://buffaloprojects.com/spaces/469-franklin",
    );
    expect(
      machineManifest.current_actions.planned_flagship_space,
    ).toBeUndefined();
  });

  it("keeps public machine freshness tied to the published jobs snapshot", async () => {
    const agentsText = await getAgentsGuide().text();
    expect(agentsText).toContain(PUBLIC_JOBS_MACHINE_STATUS);
    expect(llmsText.replace(/\s+/g, " ")).toContain(PUBLIC_JOBS_MACHINE_STATUS);
    expect(machineManifest.current_status.jobs).toContain(
      PUBLIC_JOBS_MACHINE_STATUS,
    );
    const homepage = await PublicMapLandingPage();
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

  it("links the homepage to job types, the Amherst/Getzville pilot hubs and the events hubs", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt));
    const homepage = await PublicMapLandingPage();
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
        "/events/this-weekend",
      ]),
    );
    expect(
      paths.every(
        (path) =>
          /^\/jobs(?:\/(?:part-time|full-time|remote|no-degree|internships)|\/(?:part-time|full-time)\/(?:amherst|getzville))?$/u.test(
            path,
          ) || /^\/events(?:\/[a-z0-9-]+)*$/u.test(path),
      ),
    ).toBe(true);
  });

  it("points agents at the read-only Jobs and Events MCP servers", () => {
    expect(machineManifest.current_actions.events_mcp).toBe(
      "https://buffaloprojects.com/api/events/mcp",
    );
    expect(llmsText).toContain("https://buffaloprojects.com/api/events/mcp");
    expect(llmsText).toContain("https://buffaloprojects.com/api/jobs/mcp");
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
