import { describe, expect, it } from "vitest";

import {
  defineSpaceRecord,
  InvalidSpaceGrantError,
  InvalidSpaceRecordError,
  InvalidSpaceRequestError,
  isSpaceRecord,
  parseSpaceGrant,
  parseSpaceRecord,
  parseSpaceUseRequest,
  validateSpaceGrant,
  validateSpaceRecord,
  validateSpaceUseRequest,
} from "./contracts";
import {
  SPACE_NOW as NOW,
  SPACE_OPERATOR as AUTHOR,
  spaceGrantFixture as grant,
  spaceRecordFixture,
  spaceRequestFixture as request,
} from "./testFixtures";

function record() {
  return spaceRecordFixture({
    revision: 3,
    allowedEmbedOrigins: ["https://space.example"],
    publicAvailability: {
      summary: "Open on weekdays",
      timezone: "America/New_York",
      windows: [
        {
          startsAt: "2026-09-03T13:00:00.000Z",
          endsAt: "2026-09-03T21:00:00.000Z",
          label: "Weekday hours",
        },
      ],
      author: AUTHOR,
      effectiveAt: NOW,
    },
    operatorAcceptances: [
      { organizationId: AUTHOR.id, acceptedBy: AUTHOR, acceptedAt: NOW },
    ],
    fieldAttributions: [
      { field: "displayName", author: AUTHOR, effectiveAt: NOW },
      { field: "publicCapabilities", author: AUTHOR, effectiveAt: NOW },
    ],
  });
}

describe("Space record contracts", () => {
  it("accepts complete records and freezes parsed values", () => {
    const candidate = record();

    expect(validateSpaceRecord(candidate)).toEqual([]);
    expect(isSpaceRecord(candidate)).toBe(true);
    const parsed = parseSpaceRecord(candidate);

    expect(parsed).toEqual(candidate);
    expect(Object.isFrozen(parsed)).toBe(true);
    expect(Object.isFrozen(parsed.publicCapabilities[0])).toBe(true);
    expect(Object.isFrozen(parsed.publicAvailability?.windows)).toBe(true);
    expect(defineSpaceRecord(candidate)).toBe(parsed);
  });

  it.each([
    ["unknown fields", { extra: true }, "space.extra"],
    ["slug", { slug: "Not valid" }, "slug must contain lowercase"],
    [
      "operators",
      { operatorOrganizationIds: [AUTHOR.id, AUTHOR.id] },
      "must not contain duplicates",
    ],
    [
      "website",
      { canonicalWebsite: "ftp://space.example" },
      "canonicalWebsite must be",
    ],
    [
      "origins",
      { allowedEmbedOrigins: ["https://space.example/path"] },
      "must be an origin",
    ],
    ["revision", { revision: 0 }, "revision must be a positive integer"],
  ] as const)("reports invalid %s", (_label, patch, expected) => {
    expect(
      validateSpaceRecord({ ...record(), ...patch }).some((issue) =>
        issue.includes(expected),
      ),
    ).toBe(true);
  });

  it("rejects non-record input and malformed nested authorship", () => {
    expect(validateSpaceRecord(null)).toEqual([
      "Space record must be a plain object",
    ]);
    expect(validateSpaceRecord([])).toEqual([
      "Space record must be a plain object",
    ]);
    expect(
      validateSpaceRecord({
        ...record(),
        publicCapabilities: [
          {
            id: "",
            name: "",
            description: "",
            author: { kind: "unknown", id: "", label: "" },
            effectiveAt: "invalid",
            extra: true,
          },
        ],
        publicAvailability: {
          summary: "",
          timezone: " ",
          windows: [
            {
              startsAt: "2026-09-03T21:00:00.000Z",
              endsAt: "2026-09-03T13:00:00.000Z",
              label: " ",
              extra: true,
            },
            null,
          ],
          author: null,
          effectiveAt: "invalid",
        },
      }),
    ).toEqual(
      expect.arrayContaining([
        "publicCapabilities[0].id must be a non-empty string",
        "publicCapabilities[0].author.kind is not recognized",
        "publicAvailability.windows[0] must end after it starts",
        "publicAvailability.windows[1] must be a plain object",
      ]),
    );
  });

  it("exposes structured parse errors", () => {
    expect(() => parseSpaceRecord({})).toThrow(InvalidSpaceRecordError);
    expect(() => parseSpaceRecord({})).toThrow(/Invalid Space record/);
  });
});

describe("Space grant contracts", () => {
  it("accepts and freezes a grant", () => {
    const parsed = parseSpaceGrant(grant());
    expect(parsed).toMatchObject({ id: "grant:manager", role: "manager" });
    expect(Object.isFrozen(parsed)).toBe(true);
  });

  it.each([
    ["unknown fields", { extra: true }, "grant.extra"],
    ["role", { role: "viewer" }, "grant.role is not recognized"],
    ["expiry", { expiresAt: "invalid" }, "grant.expiresAt must be"],
  ] as const)("reports invalid %s", (_label, patch, expected) => {
    expect(
      validateSpaceGrant({ ...grant(), ...patch }).some((issue) =>
        issue.includes(expected),
      ),
    ).toBe(true);
  });

  it("rejects malformed values with a typed error", () => {
    expect(validateSpaceGrant(null)).toEqual([
      "Space grant must be a plain object",
    ]);
    expect(() => parseSpaceGrant({})).toThrow(InvalidSpaceGrantError);
  });
});

describe("Space use request contracts", () => {
  it("accepts and freezes a request", () => {
    const parsed = parseSpaceUseRequest(request());
    expect(parsed).toMatchObject({ id: "request:one", status: "requested" });
    expect(Object.isFrozen(parsed)).toBe(true);
  });

  it.each([
    ["unknown fields", { extra: true }, "request.extra"],
    [
      "time",
      { requestedEndsAt: "2026-09-10T11:00:00.000Z" },
      "request must end after it starts",
    ],
    [
      "group size",
      { approximateGroupSize: 0 },
      "request.approximateGroupSize must be",
    ],
    ["status", { status: "pending" }, "request.status is not recognized"],
  ] as const)("reports invalid %s", (_label, patch, expected) => {
    expect(
      validateSpaceUseRequest({ ...request(), ...patch }).some((issue) =>
        issue.includes(expected),
      ),
    ).toBe(true);
  });

  it("rejects malformed values with a typed error", () => {
    expect(validateSpaceUseRequest([])).toEqual([
      "Space use request must be a plain object",
    ]);
    expect(() => parseSpaceUseRequest({})).toThrow(InvalidSpaceRequestError);
  });
});
