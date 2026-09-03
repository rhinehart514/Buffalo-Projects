import { describe, expect, it, vi } from "vitest";

import { createSignedNetworkFeed, parseNetworkExport } from "./portable";

const BASE_EXPORT = {
  contractVersion: "1.0.0",
  resource: { kind: "organization", id: "organization:test" },
  origin: "https://example.org",
  exportedAt: "2026-09-02T12:00:00.000Z",
  exportedBy: "person:test",
  mode: "organization-authored",
  redactedFields: [],
  continuation: null,
} as const;

describe("portable network privacy", () => {
  it.each(["firebaseUid", "meetingUrl", "refreshToken", "apiKey", "email"])(
    "rejects camelCase sensitive export field %s",
    (field) => {
      expect(() =>
        parseNetworkExport({
          ...BASE_EXPORT,
          records: [
            {
              type: "authored-record",
              id: "record:test",
              data: { [field]: "secret" },
            },
          ],
        }),
      ).toThrow("Unsafe network data");
    },
  );

  it("refuses to sign a public feed containing a sensitive nested field", async () => {
    const sign = vi.fn(async () => new Uint8Array([1, 2, 3]));
    await expect(
      createSignedNetworkFeed({
        resource: { kind: "organization", id: "organization:test" },
        origin: "https://example.org",
        issuedAt: "2026-09-02T12:00:00.000Z",
        expiresAt: "2026-09-02T13:00:00.000Z",
        sequence: 1,
        document: { public: { meetingUrl: "https://private.example/room" } },
        signer: { algorithm: "Ed25519", keyId: "key:test", sign },
      }),
    ).rejects.toThrow("Unsafe network data");
    expect(sign).not.toHaveBeenCalled();
  });
});
