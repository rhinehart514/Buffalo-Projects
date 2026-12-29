import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { z } from "zod";

import { useDeviceImport, useSaved } from "./useSaved";

import type { SavedOpportunity } from "@/next-steps/contracts";
import { pagePerson } from "@/services/http/pagePerson";
import { forgetOwnerReads } from "@/stores/ownerReads";
import { useAuthStore } from "@/stores/authStore";
import {
  mockAuth,
  mockAuthSignedOut,
  mockUser,
} from "@/test/setup/firebase-mocks";

type ImportResult = {
  imported: string[];
  alreadySaved: string[];
  unavailable: string[];
};

const account = {
  items: [] as string[],
  importSaves: vi.fn<(ids: string[]) => Promise<ImportResult>>(),
  requests: 0,
};

function savedItem(id: string): SavedOpportunity {
  return {
    id,
    kind: "event",
    title: id,
    organization: "Host",
    summary: "",
    location: "Buffalo",
    facts: [],
    href: `/events?item=${encodeURIComponent(id)}`,
    savedAt: "2026-09-10T12:00:00.000Z",
  };
}

const importRequestSchema = z.object({ ids: z.array(z.string()) });

/** The authenticated next-steps HTTP boundary, served in memory. */
async function nextStepsEndpoint(
  _input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  account.requests += 1;
  if (init?.method !== "PUT") {
    return Response.json({
      items: account.items.map(savedItem),
    });
  }
  const { ids } = importRequestSchema.parse(JSON.parse(String(init.body)));
  return Response.json(await account.importSaves(ids));
}

function signIn(uid: string | null) {
  const user = uid ? { ...mockUser, uid } : null;
  mockAuth.currentUser = user;
  act(() => {
    useAuthStore.setState({ user, initialized: true, loading: false });
  });
}

function useSavedHere() {
  const saves = useSaved();
  return { ...saves, guestImport: useDeviceImport(saves) };
}

async function renderLoaded() {
  const hook = renderHook(useSavedHere);
  await waitFor(() => expect(hook.result.current.loading).toBe(false));
  return hook;
}

beforeEach(() => {
  window.localStorage.clear();
  forgetOwnerReads();
  window.sessionStorage.clear();
  account.items = [];
  account.requests = 0;
  account.importSaves.mockReset();
  vi.stubGlobal("fetch", vi.fn(nextStepsEndpoint));
  mockAuthSignedOut();
  signIn(null);
});
afterEach(() => {
  mockAuth.currentUser = mockUser;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("retains a save for the visit when storage rejects the write", async () => {
  const { result } = renderHook(useSavedHere);
  vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
    throw new DOMException("Storage unavailable", "QuotaExceededError");
  });
  await act(async () => {
    expect(await result.current.save("event:1")).toBe("session");
  });
  expect(result.current.saved.has("event:1")).toBe(true);
  await act(async () => {
    expect(await result.current.press("event:1", "One")).toBe("removed");
  });
  expect(result.current.saved.size).toBe(0);
});

it("recovers from corrupt stored data without losing a new save", async () => {
  window.localStorage.setItem("buffalo-projects:public-map:saved:v1", "broken");
  const { result } = renderHook(useSavedHere);
  await act(async () => {
    expect(await result.current.save("event:1")).toBe("device");
  });
  expect(result.current.saved.has("event:1")).toBe(true);
});

it("keeps the authenticated saved collection stable across unchanged renders", async () => {
  account.items = ["event:1"];
  signIn("builder-1");
  const { result, rerender } = await renderLoaded();
  await waitFor(() => expect(result.current.saved.has("event:1")).toBe(true));
  const first = result.current.saved;

  rerender();

  expect(result.current.saved).toBe(first);
});

it("offers an explicit account import and retains unavailable saves locally", async () => {
  window.localStorage.setItem(
    "buffalo-projects:public-map:saved:v1",
    JSON.stringify({ version: 1, ids: ["event:1", "job:gone"] }),
  );
  signIn("builder-1");
  account.importSaves.mockResolvedValue({
    imported: ["event:1"],
    alreadySaved: [],
    unavailable: ["job:gone"],
  });
  const { result } = await renderLoaded();

  await waitFor(() => expect(result.current.guestImport?.count).toBe(2));
  let outcome;
  await act(async () => {
    outcome = await result.current.guestImport?.importAll();
  });

  expect(outcome).toEqual({
    imported: 1,
    alreadySaved: 0,
    unavailable: 1,
    failed: 0,
  });
  expect(account.importSaves).toHaveBeenCalledWith(["event:1", "job:gone"]);
  expect(result.current.guestImport?.count).toBe(1);
  expect(result.current.guestImport?.unavailableCount).toBe(1);
  expect(
    JSON.parse(
      window.localStorage.getItem("buffalo-projects:public-map:saved:v1") ??
        "null",
    ),
  ).toEqual({ version: 1, ids: ["job:gone"] });

  act(() => {
    result.current.guestImport?.forgetUnavailable();
  });
  expect(
    window.localStorage.getItem("buffalo-projects:public-map:saved:v1"),
  ).toBeNull();
});

it("keeps Not now dismissed for the same account during the browser session", async () => {
  window.localStorage.setItem(
    "buffalo-projects:public-map:saved:v1",
    JSON.stringify({ version: 1, ids: ["event:1"] }),
  );
  signIn("builder-1");
  const first = await renderLoaded();
  await waitFor(() => expect(first.result.current.guestImport?.count).toBe(1));

  act(() => {
    first.result.current.guestImport?.keepOnDevice();
  });
  expect(first.result.current.guestImport).toBeNull();
  first.unmount();

  const sameAccount = await renderLoaded();
  expect(sameAccount.result.current.guestImport).toBeNull();
  sameAccount.unmount();

  // Another person gets a new page.
  pagePerson.newPage();
  signIn("builder-2");
  const otherAccount = await renderLoaded();
  await waitFor(() =>
    expect(otherAccount.result.current.guestImport?.count).toBe(1),
  );
  act(() => {
    otherAccount.result.current.guestImport?.keepOnDevice();
  });
  otherAccount.unmount();

  signIn("builder-1");
  const firstAccountAgain = await renderLoaded();
  expect(firstAccountAgain.result.current.guestImport).toBeNull();
});

it("does not clear browser saves if the account changes during import", async () => {
  window.localStorage.setItem(
    "buffalo-projects:public-map:saved:v1",
    JSON.stringify({ version: 1, ids: ["event:1"] }),
  );
  signIn("builder-1");
  let resolveImport: (value: {
    imported: string[];
    alreadySaved: string[];
    unavailable: string[];
  }) => void = () => {};
  account.importSaves.mockReturnValue(
    new Promise((resolve) => {
      resolveImport = resolve;
    }),
  );
  const { result } = await renderLoaded();
  await waitFor(() => expect(result.current.guestImport?.count).toBe(1));

  let importPromise: Promise<unknown> = Promise.resolve();
  act(() => {
    importPromise = result.current.guestImport?.importAll() ?? importPromise;
  });
  signIn("builder-2");
  resolveImport({ imported: ["event:1"], alreadySaved: [], unavailable: [] });
  await act(async () => importPromise);

  expect(
    window.localStorage.getItem("buffalo-projects:public-map:saved:v1"),
  ).not.toBeNull();
});

it("chunks large imports and keeps network failures distinct from unavailable listings", async () => {
  const ids = Array.from({ length: 101 }, (_, index) => `event:${index}`);
  window.localStorage.setItem(
    "buffalo-projects:public-map:saved:v1",
    JSON.stringify({ version: 1, ids }),
  );
  signIn("builder-1");
  account.importSaves
    .mockResolvedValueOnce({
      imported: ids.slice(0, 100),
      alreadySaved: [],
      unavailable: [],
    })
    .mockRejectedValueOnce(new Error("Network unavailable"));
  const { result } = await renderLoaded();
  await waitFor(() => expect(result.current.guestImport?.count).toBe(101));

  let outcome;
  await act(async () => {
    outcome = await result.current.guestImport?.importAll();
  });

  expect(account.importSaves).toHaveBeenNthCalledWith(1, ids.slice(0, 100));
  expect(account.importSaves).toHaveBeenNthCalledWith(2, ["event:100"]);
  expect(outcome).toEqual({
    imported: 100,
    alreadySaved: 0,
    unavailable: 0,
    failed: 1,
  });
  expect(result.current.guestImport?.status).toBe("error");
  expect(result.current.guestImport?.unavailableCount).toBe(0);
  expect(
    JSON.parse(
      window.localStorage.getItem("buffalo-projects:public-map:saved:v1") ??
        "null",
    ),
  ).toEqual({ version: 1, ids: ["event:100"] });
});

it("unsaves a browser save at once and puts it back on undo", async () => {
  const { result } = renderHook(useSavedHere);
  await act(async () => {
    await result.current.save("event:a");
  });
  let undo: (() => Promise<boolean>) | null = null;
  await act(async () => {
    undo = await result.current.unsave("event:a");
  });
  expect(result.current.saved.has("event:a")).toBe(false);
  expect(
    window.localStorage.getItem("buffalo-projects:public-map:saved:v1"),
  ).toBeNull();
  await act(async () => {
    await undo?.();
  });
  expect(result.current.saved.has("event:a")).toBe(true);
});

it("removes an account save at once and restores the same record on undo", async () => {
  signIn("owner");
  const changed = ["new time"];
  const bodies: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      account.requests += 1;
      if (init?.method === "PUT") {
        bodies.push(JSON.parse(String(init.body)));
        return Response.json({ ok: true });
      }
      return Response.json({
        items: [{ ...savedItem("event:a"), changed }],
      });
    }),
  );
  const { result } = await renderLoaded();
  expect(result.current.items[0]?.changed).toEqual(changed);
  let undo: (() => Promise<boolean>) | null = null;
  await act(async () => {
    undo = await result.current.unsave("event:a");
  });
  await act(async () => {
    await undo?.();
  });
  expect(bodies).toEqual([
    { action: "remove", id: "event:a" },
    { action: "restore", item: savedItem("event:a") },
  ]);
});
