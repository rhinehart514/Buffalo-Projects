import { describe, expect, it } from "vitest";

import {
  toPublicClientBuilder,
  toPublicClientProjects,
  toPublicClientVouches,
} from "../builderPageHelpers";

describe("public builder page client serialization", () => {
  it("removes server-only contact and share fields before sending data to the client", () => {
    const builder = toPublicClientBuilder({
      uid: "builder-1",
      handle: "jordan",
      name: "Jordan Builder",
      email: "jordan@example.com",
      shareToken: "profile-secret",
      createdAt: new Date("2026-05-01T12:00:00.000Z"),
      tags: [],
    } as any);

    const projects = toPublicClientProjects([
      {
        id: "project-1",
        title: "Private Demo",
        privacy: "link",
        shareToken: "project-secret",
        createdAt: new Date("2026-05-02T12:00:00.000Z"),
      },
    ] as any);

    const vouches = toPublicClientVouches([
      {
        id: "vouch-1",
        authorName: "Casey",
        token: "vouch-secret",
        completedAt: new Date("2026-05-03T12:00:00.000Z"),
      },
    ] as any);

    expect(builder).not.toHaveProperty("email");
    expect(builder).not.toHaveProperty("shareToken");
    expect(projects[0]).not.toHaveProperty("shareToken");
    expect(vouches[0]).not.toHaveProperty("token");

    const serializedPayload = JSON.stringify({ builder, projects, vouches });
    expect(serializedPayload).not.toContain("jordan@example.com");
    expect(serializedPayload).not.toContain("profile-secret");
    expect(serializedPayload).not.toContain("project-secret");
    expect(serializedPayload).not.toContain("vouch-secret");
    expect(builder.createdAt).toBe("2026-05-01T12:00:00.000Z");
    expect(projects[0]?.createdAt).toBe("2026-05-02T12:00:00.000Z");
    expect(vouches[0]?.completedAt).toBe("2026-05-03T12:00:00.000Z");
  });
});
