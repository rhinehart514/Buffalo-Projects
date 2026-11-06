import { describe, expect, it } from "vitest";

import { createFirestoreFixture } from "@/test/firestoreFixture";
import { createVouchService } from "@/vouches/vouchService";

describe("injected Vouch persistence", () => {
  it("uses the same injected Vouch database for token reads and moderation", async () => {
    const fixture = createFirestoreFixture();
    const vouch = { id: "vouch", builderId: "owner", token: "token" };
    fixture.seed("vouchTokens/token", {
      token: "token",
      vouchId: "vouch",
      builderId: "owner",
      expiresAt: new Date("2099-01-01"),
    });
    fixture.seed("vouches/vouch", { visible: true });
    const vouches = createVouchService({}, fixture.db);
    expect(await vouches.getVouchTokenState("token", vouch)).toEqual({
      state: "active",
    });
    expect(
      await vouches.getVouchTokenState("token", {
        ...vouch,
        builderId: "stranger",
      }),
    ).toEqual({ state: "missing" });
    expect(
      await vouches.setVouchVisibility({
        id: "vouch",
        visible: false,
        moderatorId: "admin",
      }),
    ).toBe(true);
    expect(fixture.values.get("vouches/vouch")?.visible).toBe(false);
    expect(
      await createVouchService(
        {},
        createFirestoreFixture().db,
      ).getVouchTokenState("token", vouch),
    ).toEqual({ state: "missing" });
  });
});
