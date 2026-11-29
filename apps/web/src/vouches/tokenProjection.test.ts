import { describe, expect, it } from "vitest";

import type { OwnerVouchLink } from "./contracts";
import { countOutstandingVouchTokens, isOpenLink } from "./tokenProjection";

const NOW = Date.parse("2026-11-24T12:00:00.000Z");
const open: OwnerVouchLink = {
  id: "t1",
  token: "secret",
  projectId: null,
  note: null,
  createdAt: "2026-11-20T12:00:00.000Z",
  expiresAt: "2026-12-20T12:00:00.000Z",
  redeemed: false,
  withdrawn: false,
  revoked: false,
};

describe("a link whose witness took their vouch back", () => {
  it("is neither open nor outstanding", () => {
    const taken = { ...open, withdrawn: true };
    expect(isOpenLink(open, NOW)).toBe(true);
    expect(isOpenLink(taken, NOW)).toBe(false);
    expect(countOutstandingVouchTokens([open, taken], NOW)).toBe(1);
  });
});
