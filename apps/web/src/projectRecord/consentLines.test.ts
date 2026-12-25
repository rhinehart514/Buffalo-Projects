// @vitest-environment node
import { AGENT_SCOPE_SETS } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { CLI_CONSENT, OAUTH_CONSENT } from "./consentLines";
import { authenticateRecord } from "./http";

describe("consent lines", () => {
  it("lists one line for every scope sign-in grants, and none it doesn't", () => {
    const scopeIcons = OAUTH_CONSENT.can
      .map((line) => line.icon)
      .filter((icon) =>
        ["read", "record", "sources", "team", "manage"].includes(icon),
      );
    expect(scopeIcons).toEqual([...AGENT_SCOPE_SETS.signIn]);
  });

  it("matches what an account key gets on the record", async () => {
    const grant = await authenticateRecord(
      new Request("https://record.test/api/projects", {
        headers: { Authorization: "Bearer bp_terminal" },
      }),
      {
        agentKey: async () => null,
        legacyKey: async () => ({ uid: "ana" }),
        session: async () => null,
      },
    );
    expect(grant?.scopes).toEqual([...AGENT_SCOPE_SETS.accountKey]);
    expect(grant?.projectIds).toBeNull();
    expect(CLI_CONSENT.can.map((line) => line.icon).slice(0, 3)).toEqual([
      ...AGENT_SCOPE_SETS.accountKey,
    ]);
  });
});
