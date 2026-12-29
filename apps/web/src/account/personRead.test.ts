import { describe, expect, it } from "vitest";

import { personRead, personReadRefusal } from "./personRead";

const SITE = "https://buffaloprojects.com";

function mark(date: string, projectTitle: string | null = null) {
  return {
    uid: "u1",
    eventId: `e-${date}`,
    date,
    eventName: `Night ${date}`,
    eventPath: `/events/e-${date}`,
    host: "A host",
    venue: null,
    projectRepo: null,
    projectTitle,
    projectUrl: null,
    visible: false,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
}

describe("what a person's agent reads about them", () => {
  it("is an allowlist: name, handle, one line, nights and interests, and no id or email", () => {
    const read = personRead({
      site: SITE,
      making: [],
      builder: { name: "Ana Reyes", handle: "ana", bio: "Building Koda" },
      upcoming: [mark("2026-12-22", "Koda")],
      past: ["11", "10", "09", "08", "07", "06"].map((day) =>
        mark(`2026-12-${day}`),
      ),
      interests: [
        {
          uid: "u1",
          target: { kind: "job", id: "j1", organizationId: "acme" },
          level: "notify",
          shared: false,
          note: "a private note",
          label: "Firmware engineer at Acme",
          href: "/jobs/j1",
          createdAt: "2026-12-01T00:00:00.000Z",
          expiresAt: "2027-03-01T00:00:00.000Z",
        },
      ],
    });
    expect(read.profile).toEqual({
      name: "Ana Reyes",
      handle: "ana",
      line: "Building Koda",
      page: `${SITE}/b/ana`,
    });
    expect(read.going).toEqual([
      {
        event: "Night 2026-12-22",
        date: "2026-12-22",
        host: "A host",
        venue: null,
        link: `${SITE}/events/e-2026-12-22`,
        bringing: "Koda",
      },
    ]);
    expect(read.went).toHaveLength(5);
    expect(read.interests).toEqual([
      {
        kind: "job",
        what: "Firmware engineer at Acme",
        level: "notify",
        shared: false,
        link: `${SITE}/jobs/j1`,
        until: "2027-03-01T00:00:00.000Z",
      },
    ]);
    const text = JSON.stringify(read);
    expect(text).not.toContain("u1");
    expect(text).not.toContain("a private note");
  });

  it("answers with no profile for someone who never set one up", () => {
    expect(
      personRead({
        site: SITE,
        builder: null,
        upcoming: [],
        past: [],
        interests: [],
        making: [],
      }).profile,
    ).toBeNull();
  });

  it("is for the person and a key that reads all of theirs, never a key limited to some projects", () => {
    expect(
      personReadRefusal({ scopes: "person", projectIds: null }),
    ).toBeNull();
    expect(
      personReadRefusal({ scopes: ["read", "record"], projectIds: null }),
    ).toBeNull();
    expect(personReadRefusal({ scopes: ["record"], projectIds: null })).toBe(
      "This key may not read",
    );
    expect(personReadRefusal({ scopes: ["read"], projectIds: ["p1"] })).toMatch(
      /some projects only/u,
    );
  });
});
