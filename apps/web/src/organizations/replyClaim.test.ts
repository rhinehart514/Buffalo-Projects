// @vitest-environment node
import { describe, expect, it } from "vitest";

import type { FindOrganizationResult } from "./capabilities";
import type { OrganizationClaimRequestStore } from "./claimRequests";
import type { OrganizationRecordV1 } from "@/organizationRecord/contracts";
import type { EmployerReadLink } from "./employerRead";
import {
  claimFromReply,
  grantsAtOnce,
  REPLY_LINK_GRANT,
  type ReplyClaimDependencies,
} from "./replyClaim";

const NOW = new Date("2026-11-13T15:00:00.000Z");

const link = (overrides: Partial<EmployerReadLink> = {}): EmployerReadLink => ({
  schemaVersion: 1,
  organizationId: "org:acme",
  organizationSlug: "acme",
  organizationName: "Acme",
  siteDomain: "acme.org",
  recipientEmail: "jane@acme.org",
  createdBy: "first-ask",
  createdAt: "2026-11-10T15:00:00.000Z",
  expiresAt: "2026-12-10T15:00:00.000Z",
  revokedAt: null,
  firstOpenedAt: null,
  questions: [{ key: "cook", askIds: [], askers: 0 }],
  published: {
    cook: { answer: "still_hiring", at: "2026-11-12T15:00:00.000Z" },
  },
  lastPublishedAt: "2026-11-12T15:00:00.000Z",
  ...overrides,
});

const found = (
  stewardship: OrganizationRecordV1["stewardship"],
): FindOrganizationResult =>
  // SAFETY: only the fields the claim reads are filled in.
  ({
    found: true,
    projection: {
      generatedAt: "2026-11-01T00:00:00.000Z",
      organization: {
        id: "org:acme",
        slug: "acme",
        displayName: "Acme",
        stewardship,
        revision: 3,
      },
    },
  }) as FindOrganizationResult;

type Store = Pick<OrganizationClaimRequestStore, "createPending" | "review">;

function setup(
  options: {
    link?: EmployerReadLink | null;
    stewardship?: OrganizationRecordV1["stewardship"];
  } = {},
) {
  const calls = {
    pending: [] as Parameters<Store["createPending"]>[0][],
    reviews: [] as Parameters<Store["review"]>[0][],
  };
  const store: Store = {
    createPending: (input) => {
      calls.pending.push(input);
      return Promise.resolve({
        // SAFETY: the claim only reads the request's id.
        request: { id: "claim:1" } as never,
        created: true,
      });
    },
    review: (input) => {
      calls.reviews.push(input);
      // SAFETY: the claim ignores the review's result.
      return Promise.resolve({} as never);
    },
  };
  const dependencies: ReplyClaimDependencies = {
    openLink: () =>
      Promise.resolve(options.link === undefined ? link() : options.link),
    findOrganization: () =>
      Promise.resolve(found(options.stewardship ?? "unclaimed")),
    store,
    now: () => NOW,
  };
  return { dependencies, calls };
}

const jane = { uid: "u1", email: "Jane@acme.org", emailVerified: true };

describe("answering is the claim", () => {
  it("hands the page over at once to the address the link went to, on the org's own domain", async () => {
    const { dependencies, calls } = setup();
    expect(await claimFromReply("t", jane, dependencies)).toEqual({
      kind: "granted",
      organizationSlug: "acme",
      organizationId: "org:acme",
      organizationName: "Acme",
    });
    expect(calls.pending[0]).toMatchObject({
      claimantSubjectId: "u1",
      reason: expect.stringContaining("Answered Acme's questions"),
    });
    expect(calls.reviews[0]).toMatchObject({
      requestId: "claim:1",
      decision: "approve",
      reviewerId: REPLY_LINK_GRANT.reviewerId,
    });
  });

  it("puts anyone else's name on it for review, with the answer as evidence", async () => {
    const { dependencies, calls } = setup();
    expect(
      await claimFromReply(
        "t",
        { uid: "u2", email: "jane@gmail.com", emailVerified: true },
        dependencies,
      ),
    ).toEqual({ kind: "pending", organizationSlug: "acme" });
    expect(calls.pending).toHaveLength(1);
    expect(calls.reviews).toHaveLength(0);
    expect(grantsAtOnce("jane@acme.org", link({ siteDomain: null }))).toBe(
      false,
    );
  });

  it("sends a shared mailbox to review even when the site sits on it", async () => {
    const shared = link({
      siteDomain: "gmail.com",
      recipientEmail: "jane@gmail.com",
    });
    const { dependencies, calls } = setup({ link: shared });
    expect(
      await claimFromReply(
        "t",
        { uid: "u1", email: "jane@gmail.com", emailVerified: true },
        dependencies,
      ),
    ).toEqual({ kind: "pending", organizationSlug: "acme" });
    expect(calls.reviews).toEqual([]);
  });

  it("refuses before anything is answered, without a verified email, or once the page is held", async () => {
    expect(
      (
        await claimFromReply(
          "t",
          jane,
          setup({ link: link({ published: {} }) }).dependencies,
        )
      ).kind,
    ).toBe("answer-first");
    expect(
      (
        await claimFromReply(
          "t",
          { ...jane, emailVerified: false },
          setup().dependencies,
        )
      ).kind,
    ).toBe("verify-email");
    expect(
      (
        await claimFromReply(
          "t",
          jane,
          setup({ stewardship: "stewarded" }).dependencies,
        )
      ).kind,
    ).toBe("held");
    expect(
      (await claimFromReply("t", jane, setup({ link: null }).dependencies))
        .kind,
    ).toBe("closed");
  });
});
