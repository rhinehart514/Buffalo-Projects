/**
 * The Build area: one public page for the building side. The ship log at
 * /shipped is its front, and asks, exhibits, the science fair and the
 * production record are sections of that page. Their detail pages keep
 * their own URLs (/asks/[id], /exhibits/[id], /production/[id]).
 *
 * The old index pages redirect here with a 308 from middleware, carrying
 * their search and page cursors into the section's own parameters.
 */
export const BUILD_AREA_PATH = "/shipped";

/** Sections in page order: ship something, help someone, show the work. */
export const BUILD_AREA_SECTIONS = [
  { id: "ship-log", label: "Ship log" },
  { id: "asks", label: "Asks" },
  { id: "exhibits", label: "Exhibits" },
  { id: "science-fair", label: "Science fair" },
  { id: "production", label: "Production" },
] as const;

export type BuildAreaSection = (typeof BUILD_AREA_SECTIONS)[number]["id"];

/** Query parameters the hub reads. Each section pages on its own. */
export const BUILD_AREA_PARAMS = {
  askQuery: "askQuery",
  askCursor: "askCursor",
  exhibitCursor: "exhibitCursor",
  outputCursor: "outputCursor",
} as const;

type BuildAreaParam = keyof typeof BUILD_AREA_PARAMS;

export function buildAreaHref(
  section: BuildAreaSection,
  params: Partial<Record<BuildAreaParam, string | null>> = {},
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) {
      search.set(BUILD_AREA_PARAMS[key as BuildAreaParam], value);
    }
  }
  const query = search.toString();
  return `${BUILD_AREA_PATH}${query ? `?${query}` : ""}#${section}`;
}

/** Old index page → the section that replaced it, and how its params carry over. */
const LEGACY_INDEXES = new Map<
  string,
  {
    section: BuildAreaSection;
    params: ReadonlyArray<readonly [string, BuildAreaParam]>;
  }
>([
  [
    "/asks",
    {
      section: "asks",
      params: [
        ["query", "askQuery"],
        ["cursor", "askCursor"],
      ],
    },
  ],
  ["/exhibits", { section: "exhibits", params: [["cursor", "exhibitCursor"]] }],
  [
    "/science-fair",
    { section: "science-fair", params: [["cursor", "exhibitCursor"]] },
  ],
  [
    "/production",
    { section: "production", params: [["cursor", "outputCursor"]] },
  ],
]);

/** Where an old Build index URL now lives, or null for every other path. */
export function legacyBuildAreaRedirect(url: URL): URL | null {
  const legacy = LEGACY_INDEXES.get(url.pathname);
  if (!legacy) {
    return null;
  }
  const params: Partial<Record<BuildAreaParam, string>> = {};
  for (const [from, to] of legacy.params) {
    const value = url.searchParams.get(from);
    if (value) {
      params[to] = value;
    }
  }
  return new URL(buildAreaHref(legacy.section, params), url);
}

/** Detail pages that belong to the Build area, for navigation state. */
export function isBuildAreaPath(pathname: string): boolean {
  return (
    pathname === BUILD_AREA_PATH ||
    /^\/(?:asks|exhibits|production)\/[^/]+$/u.test(pathname)
  );
}
