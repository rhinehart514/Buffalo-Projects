import { Timestamp } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import {
  BuilderHydrationError,
  hydrateBuilderDocument,
} from "@/domain/builderHydration";

describe("hydrateBuilderDocument", () => {
  it("makes the document path authoritative and normalizes Firestore Timestamps", () => {
    const createdAt = new Date("2026-05-01T12:00:00.000Z");
    const lastActiveAt = new Date("2026-08-30T15:30:00.000Z");

    const builder = hydrateBuilderDocument("path-owner", {
      uid: "forged-owner",
      name: "Path Owner",
      handle: "path-owner",
      createdAt: Timestamp.fromDate(createdAt),
      lastActiveAt: Timestamp.fromDate(lastActiveAt),
    });

    expect(builder.uid).toBe("path-owner");
    expect(builder.createdAt).toEqual(createdAt);
    expect(builder.lastActiveAt).toEqual(lastActiveAt);
    expect(builder.createdAt).toBeInstanceOf(Date);
    expect(builder.lastActiveAt).toBeInstanceOf(Date);
  });

  it("hydrates supported legacy fields without inventing account status or activity", () => {
    const builder = hydrateBuilderDocument("legacy-owner", {
      name: "Legacy Owner",
      track: "explorer",
      mode: "cohort",
      profilePublic: true,
      school: "  University at Buffalo  ",
    });

    expect(builder).toMatchObject({
      uid: "legacy-owner",
      name: "Legacy Owner",
      handle: "",
      email: "",
      track: "builder",
      role: "builder",
      mode: "solo",
      tags: [],
      privacy: "public",
      schoolName: "University at Buffalo",
      hasApiKey: false,
    });
    expect(builder).not.toHaveProperty("status");
    expect(builder).not.toHaveProperty("createdAt");
    expect(builder).not.toHaveProperty("lastActiveAt");
    expect(builder).not.toHaveProperty("profilePublic");
  });

  it("keeps canonical school and supported scalar date shapes", () => {
    const builder = hydrateBuilderDocument("canonical-owner", {
      name: "Canonical Owner",
      school: "ub",
      createdAt: "2026-05-01T12:00:00.000Z",
      lastActiveAt: 0,
    });

    expect(builder.school).toBe("ub");
    expect(builder.schoolName).toBeUndefined();
    expect(builder.createdAt).toEqual(new Date("2026-05-01T12:00:00.000Z"));
    expect(builder.lastActiveAt).toEqual(new Date(0));
  });

  it("keeps an explicitly cleared affiliation empty after a legacy school record", () => {
    const legacy = { name: "Legacy Owner", school: "University at Buffalo" };
    expect(hydrateBuilderDocument("legacy-owner", legacy).schoolName).toBe(
      "University at Buffalo",
    );
    expect(
      hydrateBuilderDocument("legacy-owner", { ...legacy, schoolName: "" })
        .schoolName,
    ).toBe("");
    expect(
      hydrateBuilderDocument("legacy-owner", {
        ...legacy,
        schoolName: " Daemen ",
      }).schoolName,
    ).toBe("Daemen");
  });

  it("migrates the retired indigo profile theme to lake blue", () => {
    const builder = hydrateBuilderDocument("legacy-theme-owner", {
      name: "Legacy Theme Owner",
      theme: "indigo",
    });

    expect(builder.theme).toBe("lake");
  });

  it("strips every credential and unknown stored field from the read model", () => {
    const builder = hydrateBuilderDocument("secret-owner", {
      name: "Secret Owner",
      shareToken: "server-link-token",
      githubAccessToken: "github-secret",
      apiKeyHash: "api-key-hash",
      apiKeyExpiresAt: "2099-01-01T00:00:00.000Z",
      linearAccessToken: "linear-secret",
      linearWebhookSecret: "linear-webhook-secret",
      googleCalendarRefreshToken: "calendar-secret",
      webhookTokenHash: "webhook-hash",
      futureProviderCredential: "future-secret",
    });

    expect(builder).toMatchObject({
      uid: "secret-owner",
      shareToken: "server-link-token",
      hasApiKey: true,
    });
    for (const key of [
      "githubAccessToken",
      "apiKeyHash",
      "apiKeyExpiresAt",
      "linearAccessToken",
      "linearWebhookSecret",
      "googleCalendarRefreshToken",
      "webhookTokenHash",
      "futureProviderCredential",
    ]) {
      expect(builder).not.toHaveProperty(key);
    }
  });

  it("keeps valid web URLs and omits unsafe legacy URL fields", () => {
    const builder = hydrateBuilderDocument("url-owner", {
      name: "URL Owner",
      projectUrl: "javascript:alert(1)",
      githubRepoUrl: "data:text/html,unsafe",
      avatarUrl: `https://images.example.com/${"x".repeat(501)}`,
      socialLinks: {
        website: " https://example.com/profile ",
        linkedin: "http://linkedin.example/url-owner",
        twitter: "javascript:alert(1)",
        github: "",
      },
      linkedinProfile: {
        vanityHandle: "url-owner",
        profileUrl: "data:text/html,unsafe",
        syncedAt: "2026-08-30T00:00:00.000Z",
      },
      githubStats: {
        commitActivity: [],
        languages: {},
        totalStars: 0,
        totalForks: 0,
        repoCount: 2,
        topRepos: [
          {
            name: "Safe repo",
            url: "https://github.com/example/safe",
            stars: 0,
            forks: 0,
            language: null,
            description: null,
            updatedAt: "2026-08-30T00:00:00.000Z",
          },
          {
            name: "Unsafe repo",
            url: "javascript:alert(1)",
            stars: 0,
            forks: 0,
            language: null,
            description: null,
            updatedAt: "2026-08-30T00:00:00.000Z",
          },
        ],
        recentCommits: [],
        releases: [],
        syncedAt: "2026-08-30T00:00:00.000Z",
      },
    });

    expect(builder).not.toHaveProperty("projectUrl");
    expect(builder).not.toHaveProperty("githubRepoUrl");
    expect(builder).not.toHaveProperty("avatarUrl");
    expect(builder).not.toHaveProperty("linkedinProfile");
    expect(builder.socialLinks).toEqual({
      website: "https://example.com/profile",
      linkedin: "http://linkedin.example/url-owner",
    });
    expect(builder.githubStats?.topRepos).toEqual([
      expect.objectContaining({
        name: "Safe repo",
        url: "https://github.com/example/safe",
      }),
    ]);
  });

  it("retains valid http(s) profile URLs and treats empty legacy values as absent", () => {
    const builder = hydrateBuilderDocument("web-owner", {
      name: "Web Owner",
      projectUrl: "http://example.com/project",
      githubRepoUrl: "https://github.com/example/project",
      avatarUrl: "https://images.example.com/avatar.png",
      socialLinks: { website: "" },
    });

    expect(builder).toMatchObject({
      projectUrl: "http://example.com/project",
      githubRepoUrl: "https://github.com/example/project",
      avatarUrl: "https://images.example.com/avatar.png",
    });
    expect(builder.socialLinks).toBeUndefined();
  });

  it.each([
    { name: "wrong known scalar", data: { name: 42 } },
    {
      name: "wrong known array",
      data: { name: "Malformed", tags: "typescript" },
    },
    {
      name: "invalid timestamp",
      data: { name: "Malformed", lastActiveAt: "not-a-date" },
    },
    {
      name: "Project-only encrypted privacy",
      data: { name: "Malformed", privacy: "encrypted" },
    },
    {
      name: "throwing Timestamp-like value",
      data: {
        name: "Malformed",
        lastActiveAt: {
          toDate: () => {
            throw new Error("invalid timestamp");
          },
        },
      },
    },
  ])("fails closed for $name", ({ data }) => {
    expect(() => hydrateBuilderDocument("malformed-owner", data)).toThrow(
      BuilderHydrationError,
    );
  });
});
