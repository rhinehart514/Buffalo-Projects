import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OwnPageRedirect } from "./OwnPageRedirect";

import { useAuthStore } from "@/stores/authStore";
import type { User } from "@/services/firebaseAuth";
import { NextRouterFrame, recordingRouter } from "@/test/NextRouterFrame";

// oxlint-disable-next-line anti-slop/no-module-mocking -- the request sends a live Firebase ID token to /api/builder
vi.mock("@/services/http/clientRequest", () => ({
  clientRequest: vi.fn(async () => ({ builder: { handle: "ada" } })),
}));

function signedIn(uid: string | null) {
  useAuthStore.setState({
    // SAFETY: the redirect reads only the uid.
    user: uid ? ({ uid } as User) : null,
    initialized: true,
  });
}

beforeEach(() => vi.clearAllMocks());

describe("/app", () => {
  it("lands a signed-in builder on Your projects", async () => {
    signedIn("u1");
    const router = recordingRouter();
    render(
      <NextRouterFrame pathname="/app" router={router}>
        <OwnPageRedirect project={null} />
      </NextRouterFrame>,
    );
    await vi.waitFor(() => expect(router.visits).toEqual(["/projects"]));
  });

  it("lands an old project link on that project", async () => {
    signedIn("u1");
    const router = recordingRouter();
    render(
      <NextRouterFrame pathname="/app" router={router}>
        <OwnPageRedirect project="p1" />
      </NextRouterFrame>,
    );
    await vi.waitFor(() => expect(router.visits).toEqual(["/b/ada/p1"]));
  });

  it("sends someone signed out to sign in, then back", async () => {
    signedIn(null);
    const router = recordingRouter();
    render(
      <NextRouterFrame pathname="/app" router={router}>
        <OwnPageRedirect project="p1" />
      </NextRouterFrame>,
    );
    await vi.waitFor(() =>
      expect(router.visits).toEqual(["/signin?redirect=%2Fapp%3Fproject%3Dp1"]),
    );
    expect(screen.getByRole("status")).toBeInTheDocument();
  });
});
