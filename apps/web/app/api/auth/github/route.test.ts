import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { GET as callback } from "../../github/callback/signin/route";
import { POST as complete } from "./complete/route";
import { GET as start } from "./route";

import { signInErrorMessage } from "@/lib/signInErrors";
import { createFirestoreFixture } from "@/test/firestoreFixture";

interface FakeUser {
  uid: string;
  email?: string;
  emailVerified: boolean;
  disabled: boolean;
}

const harness = vi.hoisted(() => ({
  db: undefined as ReturnType<typeof createFirestoreFixture>["db"] | undefined,
  users: new Map<string, FakeUser>(),
  claim: vi.fn(async () => ({ projectIds: [] as string[] })),
}));

function fixtureDb() {
  if (!harness.db) {
    throw new Error("The Firestore fixture is set in beforeEach");
  }
  return harness.db;
}

// oxlint-disable-next-line anti-slop/no-module-mocking -- Firebase Admin is the auth boundary; the fixture stands in for it.
vi.mock("@/services/firebaseAdmin", () => {
  const notFound = () =>
    Object.assign(new Error("not found"), { code: "auth/user-not-found" });
  return {
    adminDb: {
      collection: (name: string) => fixtureDb().collection(name),
      runTransaction: (operation: never) =>
        fixtureDb().runTransaction(operation),
    },
    adminAuth: {
      getUserByEmail: vi.fn(async (email: string) => {
        const found = [...harness.users.values()].find(
          (user) => user.email === email,
        );
        if (!found) {
          throw notFound();
        }
        return found;
      }),
      getUser: vi.fn(async (uid: string) => {
        const found = harness.users.get(uid);
        if (!found) {
          throw notFound();
        }
        return found;
      }),
      createUser: vi.fn(
        async (input: { email?: string; emailVerified?: boolean }) => {
          const uid = `uid-${harness.users.size + 1}`;
          const user: FakeUser = {
            uid,
            email: input.email || undefined,
            emailVerified: input.emailVerified === true,
            disabled: false,
          };
          harness.users.set(uid, user);
          return user;
        },
      ),
      deleteUser: vi.fn(async (uid: string) => {
        harness.users.delete(uid);
      }),
      createCustomToken: vi.fn(async (uid: string) => `token-for-${uid}`),
    },
  };
});

// oxlint-disable-next-line anti-slop/no-module-mocking -- the GitHub claim reads the network; sign-in is tested apart from it.
vi.mock("@/projectRecord/read/claim", () => ({
  claimFromGitHub: harness.claim,
}));

const SITE = "https://buffaloprojects.com";

interface GitHubAccount {
  id: number;
  login: string;
  name?: string;
  bio?: string;
  emails?: Array<{ email: string; primary: boolean; verified: boolean }>;
}

function serveGitHub(account: GitHubAccount) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url === "https://github.com/login/oauth/access_token") {
        return Response.json({ access_token: "gho_test", scope: "read:user" });
      }
      if (url === "https://api.github.com/user") {
        return Response.json({
          id: account.id,
          login: account.login,
          name: account.name ?? null,
          bio: account.bio ?? null,
          avatar_url: `https://avatars.githubusercontent.com/u/${account.id}`,
        });
      }
      if (url === "https://api.github.com/user/emails") {
        return Response.json(account.emails ?? []);
      }
      throw new Error(`Unexpected fetch ${url}`);
    }),
  );
}

/** Start the door, then come back from GitHub in the same browser. */
async function roundTrip(query = "", stateOverride?: string) {
  const begun = start(new NextRequest(`${SITE}/api/auth/github${query}`));
  const authorize = new URL(begun.headers.get("location")!);
  const nonce = begun.cookies.get("github_signin_state")!.value;
  const state = stateOverride ?? authorize.searchParams.get("state")!;
  const back = new NextRequest(
    `${SITE}/api/github/callback/signin?code=abc&state=${encodeURIComponent(state)}`,
    { headers: { cookie: `github_signin_state=${nonce}` } },
  );
  return { authorize, response: await callback(back) };
}

function landing(response: Response) {
  return new URL(response.headers.get("location")!);
}

beforeEach(() => {
  harness.db = createFirestoreFixture().db;
  harness.users.clear();
  harness.claim.mockClear();
  vi.stubEnv("GITHUB_CLIENT_ID", "client-123");
  vi.stubEnv("GITHUB_CLIENT_SECRET", "secret-456");
  vi.stubEnv("OAUTH_STATE_SECRET", "state-secret");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("GET /api/auth/github", () => {
  it("sends the person to GitHub with a signed state and its own callback", () => {
    const response = start(
      new NextRequest(`${SITE}/api/auth/github?address=github.com%2Fa%2Fb`),
    );
    const location = new URL(response.headers.get("location")!);
    expect(location.origin + location.pathname).toBe(
      "https://github.com/login/oauth/authorize",
    );
    expect(location.searchParams.get("redirect_uri")).toBe(
      `${SITE}/api/github/callback/signin`,
    );
    expect(location.searchParams.get("scope")).toBe("read:user user:email");
    expect(location.searchParams.get("state")).toContain(".");
    expect(response.cookies.get("github_signin_state")?.value).toBeTruthy();
  });

  it("keeps an Organization claim on the account-only email door", () => {
    const response = start(
      new NextRequest(
        `${SITE}/api/auth/github?redirect=%2Forganizations%2Fexample%2Fclaim`,
      ),
    );
    expect(landing(response).pathname).toBe("/signin");
    expect(response.cookies.get("github_signin_state")).toBeUndefined();
  });

  it("says so on the sign-in page when GitHub is not set up", () => {
    vi.stubEnv("GITHUB_CLIENT_ID", "");
    const location = landing(start(new NextRequest(`${SITE}/api/auth/github`)));
    expect(location.pathname).toBe("/signin");
    expect(location.searchParams.get("error")).toBe("github_not_configured");
  });
});

describe("GET /api/github/callback/signin", () => {
  it("sends every way it can stop to a message about GitHub", async () => {
    const said = async (query: string) =>
      signInErrorMessage(
        landing(
          await callback(
            new NextRequest(`${SITE}/api/github/callback/signin${query}`),
          ),
        ).searchParams.get("error"),
      );
    expect(await said("?error=access_denied")).toMatch(/GitHub.*cancelled/u);
    expect(await said("?code=abc&state=forged")).toMatch(/GitHub.*expired/u);
  });

  it("rejects a tampered state before talking to GitHub", async () => {
    serveGitHub({ id: 1, login: "ada" });
    const begun = start(
      new NextRequest(`${SITE}/api/auth/github?address=example.com`),
    );
    const state = new URL(begun.headers.get("location")!).searchParams.get(
      "state",
    )!;
    const [payload, signature] = state.split(".");
    const forged = {
      ...z
        .object({ uid: z.string() })
        .passthrough()
        .parse(JSON.parse(Buffer.from(payload!, "base64url").toString("utf8"))),
      uid: "signin:evil.example",
    };
    const tampered = `${Buffer.from(JSON.stringify(forged)).toString("base64url")}.${signature}`;

    const { response } = await roundTrip("", tampered);
    expect(landing(response).searchParams.get("error")).toBe(
      "github_invalid_state",
    );
    expect(fetch).not.toHaveBeenCalled();
    expect(harness.users.size).toBe(0);
  });

  it("rejects a state replayed from another browser", async () => {
    serveGitHub({ id: 1, login: "ada" });
    const begun = start(new NextRequest(`${SITE}/api/auth/github`));
    const state = new URL(begun.headers.get("location")!).searchParams.get(
      "state",
    )!;
    const response = await callback(
      new NextRequest(
        `${SITE}/api/github/callback/signin?code=abc&state=${encodeURIComponent(state)}`,
        { headers: { cookie: "github_signin_state=someone-else" } },
      ),
    );
    expect(landing(response).searchParams.get("error")).toBe(
      "github_invalid_state",
    );
  });

  it("creates a public Builder named after the GitHub login and claims what GitHub shows", async () => {
    serveGitHub({
      id: 42,
      login: "AdaL",
      name: "Ada Lovelace",
      bio: "Engines.",
      emails: [
        { email: "old@example.com", primary: false, verified: true },
        { email: "Ada@Example.com", primary: true, verified: true },
      ],
    });
    const { response } = await roundTrip(
      `?address=${encodeURIComponent("github.com/adal/engine")}`,
    );

    const location = landing(response);
    expect(location.pathname).toBe("/github-complete");
    expect(location.searchParams.get("redirect")).toBe("/projects");
    expect(response.cookies.get("github_firebase_handoff")?.value).toBe(
      "token-for-uid-1",
    );

    const builder = (
      await fixtureDb().collection("builders").doc("uid-1").get()
    ).data()!;
    expect(builder).toMatchObject({
      handle: "adal",
      name: "Ada Lovelace",
      bio: "Engines.",
      email: "ada@example.com",
      privacy: "private",
      githubUsername: "AdaL",
    });
    expect(
      (await fixtureDb().collection("users").doc("uid-1").get()).data(),
    ).toMatchObject({ githubId: 42 });
    expect(harness.users.get("uid-1")).toMatchObject({
      email: "ada@example.com",
      emailVerified: true,
    });
    expect(harness.claim).toHaveBeenCalledWith(
      expect.anything(),
      { uid: "uid-1", login: "AdaL", address: "github.com/adal/engine" },
      expect.any(Date),
    );
  });

  it("takes the login plus a suffix when the handle is taken", async () => {
    await harness.db
      .collection("handleIndex")
      .doc("ada")
      .set({ uid: "someone-else" });
    serveGitHub({ id: 7, login: "ada" });
    await roundTrip();
    const builders = await fixtureDb().collection("builders").get();
    const own = builders.docs.find((doc) => doc.id !== "someone-else");
    expect(own?.data()["handle"]).toMatch(/^ada-[0-9a-f]{4}$/u);
  });

  it("signs an existing GitHub-bound account in without a second account", async () => {
    harness.users.set("existing", {
      uid: "existing",
      emailVerified: true,
      disabled: false,
    });
    await harness.db
      .collection("users")
      .doc("existing")
      .set({ githubId: 99, githubLogin: "grace" });
    await harness.db
      .collection("builders")
      .doc("existing")
      .set({ handle: "grace-h", name: "Grace" });
    serveGitHub({ id: 99, login: "grace" });

    const { response } = await roundTrip();
    expect(landing(response).searchParams.get("redirect")).toBe("/projects");
    expect(response.cookies.get("github_firebase_handoff")?.value).toBe(
      "token-for-existing",
    );
    expect(harness.users.size).toBe(1);
  });

  it("binds to the account made with the same verified email", async () => {
    harness.users.set("by-email", {
      uid: "by-email",
      email: "lin@example.com",
      emailVerified: true,
      disabled: false,
    });
    await harness.db
      .collection("builders")
      .doc("by-email")
      .set({ handle: "lin", name: "Lin" });
    serveGitHub({
      id: 5,
      login: "lin-gh",
      emails: [{ email: "lin@example.com", primary: true, verified: true }],
    });

    const { response } = await roundTrip();
    expect(landing(response).searchParams.get("redirect")).toBe("/projects");
    expect(
      (await fixtureDb().collection("users").doc("by-email").get()).data(),
    ).toMatchObject({ githubId: 5, githubLogin: "lin-gh" });
    expect(harness.users.size).toBe(1);
  });

  it("never binds into an unverified account with the same email", async () => {
    harness.users.set("squatter", {
      uid: "squatter",
      email: "lin@example.com",
      emailVerified: false,
      disabled: false,
    });
    serveGitHub({
      id: 5,
      login: "lin",
      emails: [{ email: "lin@example.com", primary: true, verified: true }],
    });

    const { response } = await roundTrip();
    expect(landing(response).searchParams.get("error")).toBe(
      "github_email_exists",
    );
    expect(response.cookies.get("github_firebase_handoff")).toBeUndefined();
  });

  it("refuses an account bound to a different GitHub account", async () => {
    harness.users.set("taken", {
      uid: "taken",
      email: "lin@example.com",
      emailVerified: true,
      disabled: false,
    });
    await fixtureDb().collection("users").doc("taken").set({ githubId: 1 });
    serveGitHub({
      id: 2,
      login: "lin",
      emails: [{ email: "lin@example.com", primary: true, verified: true }],
    });

    const { response } = await roundTrip();
    expect(landing(response).searchParams.get("error")).toBe(
      "github_email_exists",
    );
  });

  it("hands off nothing for a suspended Builder", async () => {
    harness.users.set("suspended", {
      uid: "suspended",
      emailVerified: true,
      disabled: false,
    });
    await fixtureDb().collection("users").doc("suspended").set({ githubId: 3 });
    await harness.db
      .collection("builders")
      .doc("suspended")
      .set({ handle: "s", status: "suspended" });
    serveGitHub({ id: 3, login: "s" });

    const { response } = await roundTrip();
    expect(landing(response).searchParams.get("error")).toBe(
      "github_unavailable",
    );
    expect(response.cookies.get("github_firebase_handoff")).toBeUndefined();
  });

  it("goes where the person was headed when they started from a page", async () => {
    serveGitHub({ id: 8, login: "kay" });
    const { response } = await roundTrip(
      `?redirect=${encodeURIComponent("/jobs/abc")}`,
    );
    expect(landing(response).searchParams.get("redirect")).toBe("/jobs/abc");
  });

  it("still signs in when reading GitHub into Projects fails", async () => {
    harness.claim.mockRejectedValueOnce(new Error("rate limited"));
    serveGitHub({ id: 9, login: "max" });
    const { response } = await roundTrip();
    expect(landing(response).searchParams.get("redirect")).toBe("/projects");
  });
});

describe("POST /api/auth/github/complete", () => {
  it("hands the token over once and clears it", () => {
    const response = complete(
      new NextRequest(`${SITE}/api/auth/github/complete`, {
        method: "POST",
        headers: { cookie: "github_firebase_handoff=tok" },
      }),
    );
    expect(response.status).toBe(200);
    expect(response.cookies.get("github_firebase_handoff")?.value).toBe("");
  });

  it("says the handoff expired without a cookie", () => {
    const response = complete(
      new NextRequest(`${SITE}/api/auth/github/complete`, { method: "POST" }),
    );
    expect(response.status).toBe(401);
  });
});
