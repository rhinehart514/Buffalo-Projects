// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  ACCOUNT_KEY_RECORD_SCOPES,
  CLI_CONSENT,
  OAUTH_CONSENT,
  SIGN_IN_SCOPES,
} from "./consentLines";
import { authenticateRecord } from "./http";
import { OAUTH_SCOPES } from "./oauth";

describe("consent lines", () => {
  it("lists one line for every scope sign-in grants, and none it doesn't", () => {
    const scopeIcons = OAUTH_CONSENT.can
      .map((line) => line.icon)
      .filter((icon) =>
        ["read", "record", "sources", "team", "manage"].includes(icon),
      );
    expect(scopeIcons).toEqual([...OAUTH_SCOPES]);
    expect([...SIGN_IN_SCOPES]).toEqual([...OAUTH_SCOPES]);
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
    expect(grant?.scopes).toEqual([...ACCOUNT_KEY_RECORD_SCOPES]);
    expect(grant?.projectIds).toBeNull();
    expect(CLI_CONSENT.can.map((line) => line.icon).slice(0, 3)).toEqual([
      ...ACCOUNT_KEY_RECORD_SCOPES,
    ]);
  });
});
