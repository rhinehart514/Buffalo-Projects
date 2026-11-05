import { describe, expect, it } from "vitest";

import {
  detailsPatch,
  draftFromBuilder,
  hasDetailsChanges,
  normalizeLinkInput,
  type ProfileDetailsDraft,
} from "./profileDetails";

import type { Builder } from "@/domain/builderContract";

const builder: Builder = {
  uid: "owner",
  name: "Mara",
  handle: "mara",
  email: "mara@example.com",
  track: "builder",
  role: "builder",
  mode: "solo",
  tags: [],
  privacy: "public",
  bio: "Builds tools for neighborhood groups.",
  socialLinks: { github: "https://github.com/mara" },
  gradYear: 2027,
  theme: "graphite",
};

function edit(change: Partial<ProfileDetailsDraft>): ProfileDetailsDraft {
  return { ...draftFromBuilder(builder), ...change };
}

describe("profile details", () => {
  it("reads an untouched draft as no change", () => {
    const draft = draftFromBuilder(builder);

    expect(detailsPatch(draft, builder)).toEqual({ ok: true, patch: {} });
    expect(hasDetailsChanges(draft, builder)).toBe(false);
  });

  it("sends only the changed fields", () => {
    const result = detailsPatch(
      edit({
        bio: "  Builds tools for tenant unions.  ",
        openTo: ["collab"],
        theme: "lake",
        showInDirectory: false,
      }),
      builder,
    );

    expect(result).toEqual({
      ok: true,
      patch: {
        bio: "Builds tools for tenant unions.",
        openTo: ["collab"],
        theme: "lake",
        showInDirectory: false,
      },
    });
  });

  it("assumes https for pasted links and keeps the other saved links", () => {
    const draft = edit({
      links: {
        ...draftFromBuilder(builder).links,
        website: "mara.dev/work",
      },
    });

    expect(detailsPatch(draft, builder)).toEqual({
      ok: true,
      patch: {
        socialLinks: {
          website: "https://mara.dev/work",
          github: "https://github.com/mara",
          linkedin: "",
          twitter: "",
        },
      },
    });
  });

  it("rejects links the server would reject before any write", () => {
    expect(normalizeLinkInput("website", "")).toBe("");
    expect(() =>
      normalizeLinkInput("website", "javascript:alert(1)"),
    ).toThrow();

    const result = detailsPatch(
      edit({
        links: {
          ...draftFromBuilder(builder).links,
          linkedin: "javascript:alert(1)",
        },
      }),
      builder,
    );

    expect(result).toEqual({
      ok: false,
      error: "LinkedIn needs to be a web address, like https://example.com.",
    });
  });

  it("validates graduation year, roles, and metric pairs like the API", () => {
    expect(detailsPatch(edit({ gradYear: "1999" }), builder)).toMatchObject({
      ok: false,
    });
    expect(detailsPatch(edit({ gradYear: "2028" }), builder)).toEqual({
      ok: true,
      patch: { gradYear: 2028 },
    });
    expect(
      detailsPatch(edit({ targetRoles: "a, b, c, d, e, f" }), builder),
    ).toMatchObject({ ok: false });
    expect(detailsPatch(edit({ metricValue: "1,200" }), builder)).toEqual({
      ok: false,
      error: "A metric needs both a number and what it measures.",
    });
  });

  it("sends discovery consent as one complete setting", () => {
    const saved = draftFromBuilder(builder).discovery;
    expect(saved.enabled).toBe(false);

    const result = detailsPatch(
      edit({
        discovery: {
          ...saved,
          enabled: true,
          allowedOrgTypes: ["accelerator"],
        },
      }),
      builder,
    );

    expect(result).toEqual({
      ok: true,
      patch: {
        discovery: {
          enabled: true,
          allowedOrgTypes: ["accelerator"],
          searchableFields: saved.searchableFields,
        },
      },
    });
    expect(
      detailsPatch(
        edit({ discovery: { ...saved, enabled: true, allowedOrgTypes: [] } }),
        builder,
      ),
    ).toMatchObject({ ok: false });
  });
});
