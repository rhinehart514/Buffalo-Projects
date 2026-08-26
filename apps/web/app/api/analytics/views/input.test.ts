import { describe, expect, it } from "vitest";

import { verifiedViewer, viewRequestSchema } from "./input";

describe("analytics view input", () => {
  it("drops caller-supplied viewer identity", () => {
    const parsed = viewRequestSchema.parse({
      handle: "Builder",
      viewerId: "spoofed-user",
      viewerName: "Spoofed User",
      viewerRole: "admin",
    });

    expect(parsed).toEqual({ handle: "builder" });
  });

  it("derives viewer identity from verified claims", () => {
    expect(
      verifiedViewer({
        uid: "verified-user",
        name: "Verified User",
        role: "recruiter",
        picture: "https://images.example/avatar.png",
        aud: "demo",
        auth_time: 0,
        exp: 1,
        firebase: { identities: {}, sign_in_provider: "custom" },
        iat: 0,
        iss: "https://securetoken.google.com/demo",
        sub: "verified-user",
      }),
    ).toEqual({
      viewerId: "verified-user",
      viewerName: "Verified User",
      viewerRole: "recruiter",
      viewerAvatarUrl: "https://images.example/avatar.png",
    });
  });
});
