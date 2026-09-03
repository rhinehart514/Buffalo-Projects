import { describe, expect, it } from "vitest";

import {
  createEmbedResponse,
  parseEmbedMessage,
  parsePublicEmbedProjection,
  buildEmbedContentSecurityPolicy,
  buildEmbedIframeUrl,
  buildFrameAncestorsDirective,
  normalizeExactHttpsOrigin,
  type EmbedConfigurationV1,
  type EmbedDependencies,
  type PublicEmbedProjectionV1,
} from "./index";

const configuration: EmbedConfigurationV1 = {
  schemaVersion: 1,
  id: "embed-org-1",
  resourceType: "organization",
  resourceId: "org-1",
  projectionVersion: "organization.v1",
  sections: ["identity", "activity", "participation"],
  theme: "light",
  locale: "en-US",
  canonicalAction: "new-tab",
  allowedOrigins: ["https://partner.example"],
  createdAt: "2026-09-01T00:00:00.000Z",
  updatedAt: "2026-09-01T00:00:00.000Z",
  revokedAt: null,
};

const projection: PublicEmbedProjectionV1 = {
  schemaVersion: 1,
  projectionVersion: "organization.v1",
  resourceType: "organization",
  resourceId: "org-1",
  revision: 3,
  title: "A public organization",
  sections: {
    identity: {
      description: "A source-backed public description.",
      links: [{ label: "Website", href: "https://partner.example/about" }],
    },
    activity: {
      jobs: [
        {
          kind: "job",
          title: "A public opening",
          href: "https://partner.example/jobs/1",
          summary: "Apply through the source owner.",
          dateLabel: null,
          sourceLabel: "Partner source",
        },
      ],
      events: [],
    },
    availability: null,
    participation: {
      label: "Learn more",
      description: "Use the source-owned route.",
      href: "https://partner.example/connect",
    },
    cohort: null,
  },
  canonicalUrl: "https://buffaloprojects.com/organizations/org-1",
  correctionUrl: "https://buffaloprojects.com/corrections/organizations/org-1",
  attribution: {
    label: "Partner source",
    href: "https://partner.example",
    freshnessLabel: "Reviewed recently",
  },
  generatedAt: "2026-09-02T00:00:00.000Z",
};

function dependencies(
  config: unknown = configuration,
  result: unknown = projection,
): EmbedDependencies {
  return {
    configurations: {
      findByResource: async () => config,
    },
    projections: {
      getPublicProjection: async () => result,
    },
    now: () => new Date("2026-09-02T12:00:00.000Z"),
  };
}

function request(origin?: string): Request {
  return new Request("https://buffaloprojects.com/embed/organizations/org-1", {
    headers: origin ? { origin } : undefined,
  });
}

describe("embed origin contract", () => {
  it("normalizes only exact HTTPS origins", () => {
    expect(normalizeExactHttpsOrigin("https://Partner.Example/")).toBe(
      "https://partner.example",
    );
    expect(
      normalizeExactHttpsOrigin("https://partner.example/path"),
    ).toBeNull();
    expect(normalizeExactHttpsOrigin("http://partner.example")).toBeNull();
    expect(normalizeExactHttpsOrigin("https://*.example")).toBeNull();
    expect(normalizeExactHttpsOrigin("https://partner.example?x=1")).toBeNull();
  });

  it("builds a frame-ancestors directive from exact configured origins", () => {
    expect(
      buildFrameAncestorsDirective([
        "https://partner.example",
        "https://another.example:443/",
      ]),
    ).toBe("https://partner.example https://another.example");
    expect(buildFrameAncestorsDirective(["*"])).toBe("'none'");
    expect(
      buildEmbedContentSecurityPolicy(["https://partner.example"]),
    ).toContain("frame-ancestors https://partner.example");
  });
});

describe("createEmbedResponse", () => {
  it("returns an escaped public document with route-local framing headers", async () => {
    const response = await createEmbedResponse({
      request: request(),
      resourceType: "organization",
      resourceId: "org-1",
      dependencies: dependencies(),
    });
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-security-policy")).toContain(
      "frame-ancestors https://partner.example",
    );
    expect(response.headers.get("x-frame-options")).toBeNull();
    expect(body).toContain("View canonical record");
    expect(body).toContain("Suggest a correction");
    expect(body).toContain("A public opening");
    expect(body).not.toContain("firebase");
  });

  it("rejects a browser origin that is not registered", async () => {
    const response = await createEmbedResponse({
      request: request("https://unregistered.example"),
      resourceType: "organization",
      resourceId: "org-1",
      dependencies: dependencies(),
    });
    expect(response.status).toBe(403);
    expect(response.headers.get("x-frame-options")).toBeNull();
    expect(response.headers.get("content-security-policy")).toContain(
      "frame-ancestors https://partner.example",
    );
  });

  it("rejects a projection that tries to widen the public contract", async () => {
    const response = await createEmbedResponse({
      request: request(),
      resourceType: "organization",
      resourceId: "org-1",
      dependencies: dependencies(configuration, {
        ...projection,
        firebaseUid: "must-not-cross-boundary",
      }),
    });
    expect(response.status).toBe(503);
  });

  it("does not expose a configuration or resource mismatch", async () => {
    const wrongResource = { ...configuration, resourceId: "org-2" };
    const response = await createEmbedResponse({
      request: request(),
      resourceType: "organization",
      resourceId: "org-1",
      dependencies: dependencies(wrongResource),
    });
    expect(response.status).toBe(404);
  });

  it("returns gone for a revoked configuration", async () => {
    const response = await createEmbedResponse({
      request: request(),
      resourceType: "organization",
      resourceId: "org-1",
      dependencies: dependencies({
        ...configuration,
        revokedAt: "2026-09-02T11:00:00.000Z",
      }),
    });
    expect(response.status).toBe(410);
  });
});

describe("public contract and optional messaging", () => {
  it("rejects private fields in a projection", () => {
    expect(
      parsePublicEmbedProjection({ ...projection, participantIds: ["secret"] }),
    ).toBeNull();
  });

  it("accepts only a bounded resize message from an allowed exact origin", () => {
    expect(
      parseEmbedMessage(
        "https://partner.example",
        { type: "buffalo:embed:resize", schemaVersion: 1, height: 320 },
        configuration.allowedOrigins,
      ),
    ).toEqual({ type: "buffalo:embed:resize", schemaVersion: 1, height: 320 });
    expect(
      parseEmbedMessage(
        "https://evil.example",
        { type: "buffalo:embed:resize", schemaVersion: 1, height: 320 },
        configuration.allowedOrigins,
      ),
    ).toBeNull();
    expect(
      parseEmbedMessage(
        "https://partner.example",
        {
          type: "buffalo:embed:resize",
          schemaVersion: 1,
          height: 999_999,
        },
        configuration.allowedOrigins,
      ),
    ).toBeNull();
  });
});

describe("client loader", () => {
  it("builds an HTTPS iframe URL without configuration or credentials", () => {
    expect(
      buildEmbedIframeUrl({
        resourceType: "organization",
        resourceId: "org-1",
      }),
    ).toBe("https://buffaloprojects.com/embed/organizations/org-1");
    expect(
      buildEmbedIframeUrl({
        resourceType: "organization",
        resourceId: "org<script",
      }),
    ).toBeNull();
  });
});
