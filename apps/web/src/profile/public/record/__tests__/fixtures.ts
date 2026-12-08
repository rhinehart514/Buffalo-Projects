import type {
  BuilderPage,
  ProjectPage,
  ProjectView,
  PublicBuilder,
} from "@/projectRecord/publicRead";

export const NOW = Date.parse("2026-12-08T15:00:00Z");
const hoursAgo = (hours: number) =>
  new Date(NOW - hours * 3_600_000).toISOString();

export const builder: PublicBuilder = {
  handle: "ada",
  name: "Ada Okafor",
  bio: "Makes tools for Buffalo food trucks.",
  avatarUrl: null,
  links: {
    website: "https://ada.dev/",
    github: "https://github.com/ada",
    linkedin: null,
    twitter: null,
  },
  contact: { kind: "site", url: "https://ada.dev/" },
  path: "/b/ada",
};

export function project(
  id: string,
  name: string,
  visibility: "public" | "private",
): ProjectView {
  return {
    id,
    name,
    description: `${name}, from its README`,
    stage: visibility === "public" ? "live" : "building",
    picture: null,
    visibility,
    status: "active",
    lastSourcedAt: hoursAgo(3),
    path: `/b/ada/${id}`,
    sources: [
      { kind: "repo", label: `ada/${id}`, url: `https://github.com/ada/${id}` },
    ],
    facts: [
      {
        id: "f1",
        name: "Stars",
        value: "42",
        unit: "",
        at: hoursAgo(3),
        checkedAt: hoursAgo(3),
        url: null,
        source: { kind: "repo", label: `ada/${id}` },
        sourced: true,
        published: true,
        publishable: true,
      },
    ],
    lines: [
      {
        id: "e1",
        kind: "release",
        title: "Released v1.2.0",
        at: hoursAgo(5),
        checkedAt: hoursAgo(3),
        url: `https://github.com/ada/${id}/releases/v1.2.0`,
        source: { kind: "repo", label: `ada/${id}` },
        sourced: true,
        published: true,
        publishable: true,
      },
      {
        id: "e2",
        kind: "commit",
        title: "Fix the menu sync",
        at: hoursAgo(8),
        checkedAt: hoursAgo(3),
        url: null,
        source: { kind: "repo", label: `ada/${id}` },
        sourced: true,
        published: false,
        publishable: true,
      },
    ],
  };
}

export const visitorPage: BuilderPage = {
  builder,
  projects: [project("truckmap", "TruckMap", "public")],
  isOwner: false,
  privacy: null,
};

export const ownerPage: BuilderPage = {
  builder,
  projects: [
    project("truckmap", "TruckMap", "public"),
    project("ledger", "Ledger", "private"),
  ],
  isOwner: true,
  privacy: "public",
};

export function projectPage(owner: boolean): ProjectPage {
  const view = project("truckmap", "TruckMap", "public");
  return {
    builder,
    isOwner: owner,
    project: owner
      ? view
      : { ...view, lines: view.lines.filter((line) => line.published) },
  };
}
