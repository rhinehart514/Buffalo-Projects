import { describe, expect, it } from "vitest";

import { openAddress, opensFor } from "./sharedProject";

import { importedProjectSchema } from "@/projectImport/github";
import type { SharingLevel } from "@/projectImport/model";

const project = importedProjectSchema.parse({
  fullName: "me/puckapi",
  name: "puckapi",
  owner: "me",
  ownerIsOrg: false,
  private: false,
  description: null,
  topics: [],
  languages: [],
  liveUrl: null,
  liveUrlSource: null,
  liveStatus: null,
  lastDeploy: null,
  pushedAt: "2026-11-23T12:00:00Z",
  commits30d: 1,
  commitsCapped: false,
  agentCommits30d: 0,
  activeDays30d: 1,
  people: ["me", "tasha-o"],
  agents: [],
  stage: "building",
  findings: [],
});

const at = (sharing: SharingLevel, team?: string[]) => ({
  login: "me",
  choices: { "me/puckapi": { show: true, sharing, team } },
});
const reader = (name: string, github?: string) =>
  ({ kind: "person", name, github }) as const;

describe("who a shared project still opens for", () => {
  it("opens for nobody once it is private", () => {
    expect(opensFor(at("private"), project, reader("Tasha"))).toBe(false);
  });

  it("opens for anyone holding a link when it is link only or public", () => {
    expect(opensFor(at("link"), project, reader("Anyone"))).toBe(true);
    expect(opensFor(at("public"), project, reader("Anyone"))).toBe(true);
  });

  it("opens a team project only for the people on it", () => {
    const team = at("team", ["Jamal Reed"]);
    expect(opensFor(team, project, reader("jamal reed"))).toBe(true);
    expect(opensFor(team, project, reader("Tasha", "tasha-o"))).toBe(true);
    expect(opensFor(team, project, reader("@tasha-o"))).toBe(true);
    expect(opensFor(team, project, reader("Mika Laine"))).toBe(false);
  });
});

describe("where Open goes", () => {
  it("prefers the live site, then a public repository, never a private one", () => {
    expect(openAddress({ ...project, liveUrl: "https://puck.dev/" })).toBe(
      "https://puck.dev/",
    );
    expect(openAddress(project)).toBe("https://github.com/me/puckapi");
    expect(openAddress({ ...project, private: true })).toBeNull();
    expect(
      openAddress({
        ...project,
        liveUrl: "javascript:alert(1)",
        private: true,
      }),
    ).toBeNull();
  });

  it("has no repository for a project added by its address", () => {
    expect(
      openAddress({ ...project, owner: "link", fullName: "link/page" }),
    ).toBeNull();
  });
});
