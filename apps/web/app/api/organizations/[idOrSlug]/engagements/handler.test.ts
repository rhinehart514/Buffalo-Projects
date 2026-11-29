// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  createOrganizationEngagementsHandlers,
  type OrganizationEngagementsDependencies,
} from "./handler";

import type { NetworkSubject } from "@/lib/http/networkAuth";
import { OrganizationTeamError } from "@/organizations/managementErrors";
import type { ProjectEngagement } from "@/projectEngagements/contracts";

const steward: NetworkSubject = {
  uid: "person:steward",
  email: "maria@lakeside.example",
  emailVerified: true,
  isAdmin: false,
};
const visitor: NetworkSubject = { ...steward, uid: "person:visitor" };

function handlers(subject: NetworkSubject | null) {
  const invalidated: string[] = [];
  // The engagement service checks grants; this stands in for that check.
  const refuse = () =>
    Promise.reject(new OrganizationTeamError("Organization unavailable.", 404));
  const deps: Partial<OrganizationEngagementsDependencies> = {
    authenticate: () => Promise.resolve(subject),
    rateLimit: () => Promise.resolve({ allowed: true }),
    list: (_id, who) =>
      who.uid === steward.uid ? Promise.resolve([]) : refuse(),
    answer: (_id, who) =>
      who.uid === steward.uid
        ? // SAFETY: the route reads only the state.
          Promise.resolve({ state: "active" } as ProjectEngagement)
        : refuse(),
    invalidate: (id) => invalidated.push(id),
  };
  return { ...createOrganizationEngagementsHandlers(deps), invalidated };
}

const confirm = () =>
  new Request("https://bp.test/api/organizations/org:lakeside/engagements", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      action: "confirm",
      id: "engagement-1",
      expectedRevision: 1,
      note: "",
    }),
  });

describe("the page's engagement requests", () => {
  it("let a grant holder confirm, and clear the cached page", async () => {
    const mine = handlers(steward);
    const response = await mine.act(confirm(), "org:lakeside");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ state: "active" });
    expect(mine.invalidated).toEqual(["org:lakeside"]);
  });

  it("let a grant holder propose, accept delivered work, and ask for changes", async () => {
    const mine = handlers(steward);
    for (const body of [
      {
        action: "propose",
        projectUrl: "https://buffaloprojects.com/b/maker/room-booking",
        role: "host",
        showCredit: true,
      },
      { action: "accept", id: "engagement-1", expectedRevision: 5 },
      {
        action: "request_changes",
        id: "engagement-1",
        expectedRevision: 5,
        note: "Add a cancel button",
      },
    ]) {
      const response = await mine.act(
        new Request(
          "https://bp.test/api/organizations/org:lakeside/engagements",
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
          },
        ),
        "org:lakeside",
      );
      expect(response.status).toBe(200);
    }
    expect(mine.invalidated).toHaveLength(3);
  });

  it("refuse a body that is not one of the commands", async () => {
    const mine = handlers(steward);
    const response = await mine.act(
      new Request(
        "https://bp.test/api/organizations/org:lakeside/engagements",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            action: "deliver",
            id: "x",
            expectedRevision: 1,
          }),
        },
      ),
      "org:lakeside",
    );
    expect(response.status).toBe(400);
    expect(mine.invalidated).toEqual([]);
  });

  it("tell anyone without a grant nothing is here", async () => {
    const theirs = handlers(visitor);
    expect(
      (await theirs.read(new Request("https://bp.test/x"), "org:lakeside"))
        .status,
    ).toBe(404);
    expect((await theirs.act(confirm(), "org:lakeside")).status).toBe(404);
    expect(theirs.invalidated).toEqual([]);
  });

  it("ask anyone signed out to sign in", async () => {
    expect((await handlers(null).act(confirm(), "org:lakeside")).status).toBe(
      401,
    );
  });
});
