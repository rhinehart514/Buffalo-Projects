// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { authoredFields, createTeamOnPageHandlers } from "./handler";

import type { NetworkSubject } from "@/services/http/networkAuth";
import { OrganizationTeamError } from "@/organizations/managementErrors";
import type {
  TeamOnPageCommand,
  TeamOnPageRecord,
} from "@/organizations/teamOnPageContracts";

const steward: NetworkSubject = {
  uid: "person:steward",
  email: "maria@lakeside.example",
  emailVerified: true,
  isAdmin: false,
};
const visitor: NetworkSubject = { ...steward, uid: "person:visitor" };

const record: TeamOnPageRecord = {
  organizationId: "org:lakeside",
  role: "steward",
  people: 3,
  verified: true,
  authored: { revision: 4, description: null, website: null, links: [] },
  adjustments: [],
  offerings: [],
  posted: {},
  answers: {},
};

function handlers(subject: NetworkSubject | null) {
  // Only the steward's grant lets them in: a stand-in for readTeamOnPage and
  // for the grant checks each write makes against Firestore.
  const holds = (who: NetworkSubject) => who.uid === steward.uid;
  const refuse = () => {
    throw new OrganizationTeamError("Organization unavailable.", 404);
  };
  const answer = vi.fn(
    (_id: string, by: { kind: string; subject?: NetworkSubject }) =>
      by.subject && holds(by.subject) ? Promise.resolve([]) : refuse(),
  );
  const describe = vi.fn((_id: string, who: NetworkSubject) =>
    holds(who) ? Promise.resolve() : refuse(),
  );
  const built = createTeamOnPageHandlers({
    authenticate: () => Promise.resolve(subject),
    rateLimit: () => Promise.resolve({ allowed: true }),
    read: (_id, who) => Promise.resolve(holds(who) ? record : null),
    answer,
    adjust: refuse,
    offering: refuse,
    describe,
  });
  return { ...built, answer, describe };
}

const post = (
  body: TeamOnPageCommand | { readonly do: string; readonly changeId?: string },
) =>
  new Request("https://bp.test/api/organizations/org:lakeside/team", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
const get = () =>
  new Request("https://bp.test/api/organizations/org:lakeside/team");

const answerCommand = {
  do: "answer",
  answer: { recordId: "cnc", label: "CNC Machinist", answer: "filled" },
} satisfies TeamOnPageCommand;

describe("the page's team controls", () => {
  it("give a grant holder the team's view of the page", async () => {
    const response = await handlers(steward).read(get(), "org:lakeside");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ record: { people: 3 } });
  });

  it("show a signed-in visitor without a grant nothing at all", async () => {
    const response = await handlers(visitor).read(get(), "org:lakeside");
    expect(response.status).toBe(404);
    expect(await response.json()).not.toHaveProperty("record");
  });

  it("ask anyone signed out to sign in, and read nothing", async () => {
    expect((await handlers(null).read(get(), "org:lakeside")).status).toBe(401);
    expect(
      (await handlers(null).act(post(answerCommand), "org:lakeside")).status,
    ).toBe(401);
  });

  it("let a grant holder answer a role, and nobody else", async () => {
    const mine = handlers(steward);
    expect((await mine.act(post(answerCommand), "org:lakeside")).status).toBe(
      200,
    );
    expect(mine.answer).toHaveBeenCalledWith(
      "org:lakeside",
      { kind: "team", subject: steward },
      [answerCommand.answer],
    );
    const theirs = handlers(visitor);
    expect((await theirs.act(post(answerCommand), "org:lakeside")).status).toBe(
      404,
    );
  });

  it("let only a grant holder change what the page says", async () => {
    const command: TeamOnPageCommand = {
      do: "describe",
      describe: {
        expectedRevision: 4,
        description: "Robot cells for WNY manufacturers.",
        website: "lakeside.example",
        links: [],
      },
    };
    expect(
      (await handlers(steward).act(post(command), "org:lakeside")).status,
    ).toBe(200);
    expect(
      (await handlers(visitor).act(post(command), "org:lakeside")).status,
    ).toBe(404);
  });

  it("send a correction and a publish to the grant checks, which decide", async () => {
    const correction = {
      do: "adjust",
      adjust: {
        recordType: "jobs.opening",
        recordId: "cnc",
        expectedRevision: 0,
        fields: {
          closed: false,
          pay: "$40 an hour",
          location: null,
          note: null,
        },
      },
    } satisfies TeamOnPageCommand;
    const publish = {
      do: "offering",
      offering: { action: "publish", id: "office-hours", expectedRevision: 2 },
    } satisfies TeamOnPageCommand;
    // The stand-in grant checks refuse both writes, so the page hears 404.
    for (const command of [correction, publish]) {
      const response = await handlers(visitor).act(
        post(command),
        "org:lakeside",
      );
      expect(response.status).toBe(404);
    }
  });

  it("stop someone who sends too many changes", async () => {
    const built = createTeamOnPageHandlers({
      authenticate: () => Promise.resolve(steward),
      rateLimit: () => Promise.resolve({ allowed: false }),
    });
    const response = await built.act(post(answerCommand), "org:lakeside");
    expect(response.status).toBe(429);
  });

  it("refuse a command it does not know", async () => {
    const response = await handlers(steward).act(
      post({ do: "promote" }),
      "org:lakeside",
    );
    expect(response.status).toBe(400);
  });
});

describe("authoredFields", () => {
  it("stores a bare website as a link, and empty words as nothing said", () => {
    expect(
      authoredFields({
        expectedRevision: 1,
        description: "  ",
        website: "lakeside.example",
        links: [],
      }),
    ).toEqual({
      authoredDescription: null,
      canonicalWebsite: "https://lakeside.example",
      authoredLinks: [],
    });
  });
});

describe("letting an agent keep the jobs current", () => {
  const command: TeamOnPageCommand = {
    do: "agent",
    agent: { keyId: "k1", on: true },
  };
  const posting = () => {
    const turn = vi.fn().mockResolvedValue(undefined);
    const undo = vi.fn().mockResolvedValue(undefined);
    const view = vi.fn().mockResolvedValue({ agents: [], changes: [] });
    return {
      turn,
      undo,
      agents: {
        posting: {
          turn,
          undo,
          view,
          sync: vi.fn(),
          mayPost: vi.fn(),
        },
        own: () => Promise.resolve([]),
      },
    };
  };

  it("has no switch, list or undo while closed", async () => {
    const closed = handlers(steward);
    expect((await closed.act(post(command), "org:lakeside")).status).toBe(404);
    expect(
      (
        await closed.act(
          post({ do: "undo", changeId: "c1" } as const),
          "org:lakeside",
        )
      ).status,
    ).toBe(404);
  });

  it("turns it on only for a signed-in person, never for a key", async () => {
    const stand = posting();
    const signedOut = createTeamOnPageHandlers({
      agents: stand.agents,
      rateLimit: () => Promise.resolve({ allowed: true }),
    });
    // The real sign-in check: an agent key is not a person.
    const asKey = post(command);
    asKey.headers.set("authorization", "Bearer bpk_k1.secret");
    expect((await signedOut.act(asKey, "org:lakeside")).status).toBe(401);
    expect(stand.turn).not.toHaveBeenCalled();

    const signedIn = createTeamOnPageHandlers({
      agents: stand.agents,
      authenticate: () => Promise.resolve(steward),
      rateLimit: () => Promise.resolve({ allowed: true }),
    });
    expect((await signedIn.act(post(command), "org:lakeside")).status).toBe(
      200,
    );
    expect(stand.turn).toHaveBeenCalledWith(
      "org:lakeside",
      steward,
      "k1",
      true,
    );
  });
});
