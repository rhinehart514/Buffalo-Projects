import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { pagePerson } from "@/services/http/pagePerson";
import {
  mockAuth,
  mockAuthSignedOut,
  mockSignInWithCustomToken,
  mockUser,
} from "@/test/setup/firebase-mocks";

import { useHandoffSignIn } from "./useHandoffSignIn";

const bo = {
  ...mockUser,
  uid: "bo",
  email: "bo@example.test",
  metadata: { creationTime: "x", lastSignInTime: "y" },
};
let handoffs = 0;

beforeEach(() => {
  handoffs = 0;
  window.sessionStorage.clear();
  mockAuthSignedOut();
  mockSignInWithCustomToken.mockImplementation(async () => {
    mockAuth.currentUser = bo;
    return { user: bo };
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      if (!String(input).endsWith("/complete")) {
        return Response.json({});
      }
      // The cookie works once.
      handoffs += 1;
      return handoffs === 1
        ? Response.json({ customToken: "token" })
        : Response.json({ error: "Spent" }, { status: 401 });
    }),
  );
});
afterEach(() => {
  mockAuth.currentUser = mockUser;
  vi.unstubAllGlobals();
});

it("signs in someone new without loading the page again", async () => {
  pagePerson.newPage();
  const { result } = renderHook(() => useHandoffSignIn("GitHub"));
  await waitFor(() => expect(result.current).toBe("signedIn"));
  expect(window.sessionStorage.length).toBe(0);
});

it("finishes on the page that loads again when it replaced someone else", async () => {
  pagePerson.remember("ana");
  const old = renderHook(() => useHandoffSignIn("GitHub"));
  await waitFor(() =>
    expect(document.documentElement.style.display).toBe("none"),
  );
  expect(old.result.current).toBe("working");
  old.unmount();

  pagePerson.newPage();
  const { result } = renderHook(() => useHandoffSignIn("GitHub"));
  await waitFor(() => expect(result.current).toBe("signedIn"));
  expect(handoffs).toBe(1);
});
