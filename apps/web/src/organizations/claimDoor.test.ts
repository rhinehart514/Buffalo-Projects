// @vitest-environment node
import { describe, expect, it } from "vitest";

import type { FindOrganizationResult } from "./capabilities";
import {
  claimDoorSaid,
  claimFromPage,
  claimsAtOnce,
  WORK_EMAIL_REVIEWER,
  type ClaimDoorDependencies,
} from "./claimDoor";
import type { OrganizationClaimRequestStore } from "./claimRequests";
import type { OrganizationRecordV1 } from "@/organizationRecord/contracts";

const NOW = new Date("2026-11-18T15:00:00.000Z");

const found = (
  stewardship: OrganizationRecordV1["stewardship"],
  canonicalWebsite: string | null = "https://www.lakesiderobotics.com",
): FindOrganizationResult =>
  // SAFETY: only the fields the claim reads are filled in.
  ({
    found: true,
    projection: {
      generatedAt: "2026-11-01T00:00:00.000Z",
      organization: {
        id: "org:lakeside",
        slug: "lakeside-robotics",
        displayName: "Lakeside Robotics",
        stewardship,
        canonicalWebsite,
        revision: 2,
      },
    },
  }) as FindOrganizationResult;

type Store = ClaimDoorDependencies["store"];

function setup(
  options: {
    stewardship?: OrganizationRecordV1["stewardship"];
    website?: string | null;
    admitted?: boolean;
  } = {},
) {
  const calls = {
    pending: [] as Parameters<Store["createPending"]>[0][],
    reviews: [] as Parameters<Store["review"]>[0][],
    joined: [] as string[],
  };
  const store: Pick<OrganizationClaimRequestStore, "createPending" | "review"> =
    {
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
  const dependencies: ClaimDoorDependencies = {
    findOrganization: () =>
      Promise.resolve(
        found(options.stewardship ?? "unclaimed", options.website),
      ),
    store,
    admitted: () => options.admitted ?? true,
    joinTeam: (input) => {
      calls.joined.push(input.uid);
      return Promise.resolve();
    },
    now: () => NOW,
  };
  return { calls, dependencies };
}

const payload = { organizationId: "org:lakeside" };

describe("claiming an Organization's page on the page", () => {
  it("hands the page at once to a verified email on the Organization's own domain", async () => {
    const { calls, dependencies } = setup();
    const outcome = await claimFromPage(
      payload,
      { uid: "person:maria", email: "maria@lakesiderobotics.com" },
      dependencies,
    );
    expect(outcome.kind).toBe("granted");
    expect(calls.pending).toHaveLength(1);
    expect(calls.reviews).toMatchObject([
      { decision: "approve", reviewerId: WORK_EMAIL_REVIEWER },
    ]);
    expect(calls.joined).toEqual(["person:maria"]);
  });

  it("sends any other address to the review queue, granting nothing", async () => {
    const { calls, dependencies } = setup();
    const outcome = await claimFromPage(
      payload,
      { uid: "person:sam", email: "sam@gmail.com" },
      dependencies,
    );
    expect(outcome.kind).toBe("pending");
    expect(calls.pending).toHaveLength(1);
    expect(calls.reviews).toEqual([]);
    expect(calls.joined).toEqual([]);
  });

  it("reviews every claim when the page has no website to match", async () => {
    const { calls, dependencies } = setup({ website: null });
    const outcome = await claimFromPage(
      payload,
      { uid: "person:maria", email: "maria@lakesiderobotics.com" },
      dependencies,
    );
    expect(outcome.kind).toBe("pending");
    expect(calls.reviews).toEqual([]);
  });

  it("leaves a page someone keeps as it is", async () => {
    const { calls, dependencies } = setup({ stewardship: "stewarded" });
    const outcome = await claimFromPage(
      payload,
      { uid: "person:maria", email: "maria@lakesiderobotics.com" },
      dependencies,
    );
    expect(outcome.kind).toBe("held");
    expect(calls.pending).toEqual([]);
  });

  it("keeps the beta gate: someone outside it is queued for review, never granted", async () => {
    const { calls, dependencies } = setup({ admitted: false });
    const outcome = await claimFromPage(
      payload,
      { uid: "person:maria", email: "maria@lakesiderobotics.com" },
      dependencies,
    );
    expect(outcome.kind).toBe("beta");
    expect(calls.pending).toHaveLength(1);
    expect(calls.reviews).toEqual([]);
    expect(calls.joined).toEqual([]);
    expect(claimDoorSaid(outcome)).toMatch(/saved for review/u);
  });
});

describe("claimsAtOnce", () => {
  it("takes the Organization's domain and its subdomains", () => {
    expect(
      claimsAtOnce("a@lakesiderobotics.com", "https://lakesiderobotics.com"),
    ).toBe(true);
    expect(
      claimsAtOnce(
        "a@hr.lakesiderobotics.com",
        "https://www.lakesiderobotics.com",
      ),
    ).toBe(true);
  });

  it("never takes a shared mailbox, even when the website sits on it", () => {
    expect(claimsAtOnce("a@gmail.com", "https://lakesiderobotics.com")).toBe(
      false,
    );
    expect(claimsAtOnce("a@gmail.com", "https://gmail.com")).toBe(false);
  });

  it("never takes a lookalike domain", () => {
    expect(
      claimsAtOnce("a@notlakesiderobotics.com", "https://lakesiderobotics.com"),
    ).toBe(false);
  });
});
