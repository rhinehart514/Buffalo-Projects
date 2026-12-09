import { describe, expect, it } from "vitest";

import { linkProject, openAddress } from "./sharedProjectView";

import type { ProjectView } from "@/projectRecord/publicRead";

const NOW = Date.parse("2026-12-09T12:00:00Z");

const view = (
  over: Partial<ProjectView> = {},
): Pick<
  ProjectView,
  "name" | "description" | "picture" | "sources" | "facts"
> => ({
  name: "Puck API",
  description: "Scores for pickup hockey",
  picture: null,
  sources: [],
  facts: [],
  ...over,
});

describe("where Open goes", () => {
  it("prefers the site, then a repository its owner shows", () => {
    expect(
      openAddress(
        view({
          sources: [
            {
              kind: "repo",
              label: "me/puckapi",
              url: "https://github.com/me/puckapi",
            },
            { kind: "site", label: "puck.dev", url: "https://puck.dev/" },
          ],
        }),
      ),
    ).toBe("https://puck.dev/");
    expect(
      openAddress(
        view({
          sources: [
            {
              kind: "repo",
              label: "me/puckapi",
              url: "https://github.com/me/puckapi",
            },
          ],
        }),
      ),
    ).toBe("https://github.com/me/puckapi");
  });

  it("never opens an address that is not http(s), and has none without a source", () => {
    expect(
      openAddress(
        view({
          sources: [{ kind: "site", label: "x", url: "javascript:alert(1)" }],
        }),
      ),
    ).toBeNull();
    expect(openAddress(view())).toBeNull();
  });
});

describe("a shared project is its record", () => {
  it("shows the record's name, line and only what a source said", () => {
    const shown = linkProject(
      view({
        picture: "https://puck.dev/og.png",
        sources: [
          { kind: "site", label: "puck.dev", url: "https://www.puck.dev/" },
        ],
        facts: [
          {
            id: "f1",
            name: "Stars",
            value: "12",
            unit: "",
            at: "2026-12-08T12:00:00Z",
            checkedAt: "2026-12-08T12:00:00Z",
            url: null,
            source: { kind: "repo", label: "me/puckapi" },
            sourced: true,
            published: true,
            publishable: true,
          },
          {
            id: "f2",
            name: "Users",
            value: "40",
            unit: "",
            at: "2026-12-08T12:00:00Z",
            checkedAt: "2026-12-08T12:00:00Z",
            url: null,
            source: null,
            sourced: false,
            published: true,
            publishable: true,
          },
        ],
      }),
      NOW,
    );
    expect(shown).toMatchObject({
      name: "Puck API",
      sub: "Scores for pickup hockey",
      liveUrl: "puck.dev",
      openUrl: "https://www.puck.dev/",
      picture: true,
    });
    expect(shown.facts).toHaveLength(1);
    expect(shown.facts[0]?.says).toBe("Stars: 12");
    expect(shown.facts[0]?.behind).toMatch(/^me\/puckapi · checked /u);
  });
});
