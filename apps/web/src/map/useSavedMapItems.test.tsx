import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { useSavedMapItems } from "./useSavedMapItems";

const mocks = vi.hoisted(() => ({
  auth: { user: null as { uid: string } | null, initialized: true },
  account: {
    data: { items: [] as { id: string }[] },
    loading: false,
    error: "",
  },
  importGuestSaves: vi.fn(),
  nextSteps: vi.fn(),
}));
vi.mock("@/stores/authStore", () => {
  const useAuthStore = (select: (state: typeof mocks.auth) => unknown) =>
    select(mocks.auth);
  useAuthStore.getState = () => mocks.auth;
  return { useAuthStore };
});
vi.mock("@/next-steps/useNextSteps", () => ({
  useNextSteps: () => mocks.account,
}));
vi.mock("@/next-steps/client", () => ({
  importGuestSavesRequest: mocks.importGuestSaves,
  nextStepsRequest: mocks.nextSteps,
}));

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  mocks.auth.user = null;
  mocks.account.data.items = [];
  mocks.account.loading = false;
  mocks.account.error = "";
  vi.clearAllMocks();
});
afterEach(() => vi.restoreAllMocks());

it("retains a save for the visit when storage rejects the write", async () => {
  const { result } = renderHook(() => useSavedMapItems());
  vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
    throw new DOMException("Storage unavailable", "QuotaExceededError");
  });
  await act(async () => {
    expect(await result.current.toggle("event:1")).toBe("session");
  });
  expect(result.current.saved.has("event:1")).toBe(true);
  await act(async () => {
    expect(await result.current.toggle("event:1")).toBe("removed");
  });
  expect(result.current.saved.size).toBe(0);
});

it("recovers from corrupt stored data without losing a new save", async () => {
  window.localStorage.setItem("buffalo-projects:public-map:saved:v1", "broken");
  const { result } = renderHook(() => useSavedMapItems());
  await act(async () => {
    expect(await result.current.toggle("event:1")).toBe("saved");
  });
  expect(result.current.saved.has("event:1")).toBe(true);
});

it("keeps the authenticated saved collection stable across unchanged renders", () => {
  mocks.auth.user = { uid: "builder-1" };
  mocks.account.data.items = [{ id: "event:1" }];
  const { result, rerender } = renderHook(() => useSavedMapItems());
  const first = result.current.saved;

  rerender();

  expect(result.current.saved).toBe(first);
  expect(result.current.saved.has("event:1")).toBe(true);
});

it("offers an explicit account import and retains unavailable saves locally", async () => {
  window.localStorage.setItem(
    "buffalo-projects:public-map:saved:v1",
    JSON.stringify({ version: 1, ids: ["event:1", "job:gone"] }),
  );
  mocks.auth.user = { uid: "builder-1" };
  mocks.importGuestSaves.mockResolvedValue({
    imported: ["event:1"],
    alreadySaved: [],
    unavailable: ["job:gone"],
  });
  const { result } = renderHook(() => useSavedMapItems());

  expect(result.current.guestImport?.count).toBe(2);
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
  expect(mocks.importGuestSaves).toHaveBeenCalledWith(
    ["event:1", "job:gone"],
    "builder-1",
  );
  expect(result.current.guestImport?.count).toBe(1);
  expect(result.current.guestImport?.unavailableCount).toBe(1);
  expect(
    JSON.parse(
      window.localStorage.getItem("buffalo-projects:public-map:saved:v1")!,
    ),
  ).toEqual({ version: 1, ids: ["job:gone"] });

  act(() => result.current.guestImport?.forgetUnavailable());
  expect(
    window.localStorage.getItem("buffalo-projects:public-map:saved:v1"),
  ).toBeNull();
});

it("keeps Not now dismissed for the same account during the browser session", () => {
  window.localStorage.setItem(
    "buffalo-projects:public-map:saved:v1",
    JSON.stringify({ version: 1, ids: ["event:1"] }),
  );
  mocks.auth.user = { uid: "builder-1" };
  const first = renderHook(() => useSavedMapItems());

  act(() => first.result.current.guestImport?.keepOnDevice());
  expect(first.result.current.guestImport).toBeNull();
  first.unmount();

  const sameAccount = renderHook(() => useSavedMapItems());
  expect(sameAccount.result.current.guestImport).toBeNull();
  sameAccount.unmount();

  mocks.auth.user = { uid: "builder-2" };
  const otherAccount = renderHook(() => useSavedMapItems());
  expect(otherAccount.result.current.guestImport?.count).toBe(1);
  act(() => otherAccount.result.current.guestImport?.keepOnDevice());
  otherAccount.unmount();

  mocks.auth.user = { uid: "builder-1" };
  const firstAccountAgain = renderHook(() => useSavedMapItems());
  expect(firstAccountAgain.result.current.guestImport).toBeNull();
});

it("does not clear browser saves if the account changes during import", async () => {
  window.localStorage.setItem(
    "buffalo-projects:public-map:saved:v1",
    JSON.stringify({ version: 1, ids: ["event:1"] }),
  );
  mocks.auth.user = { uid: "builder-1" };
  let resolveImport!: (value: {
    imported: string[];
    alreadySaved: string[];
    unavailable: string[];
  }) => void;
  mocks.importGuestSaves.mockReturnValue(
    new Promise((resolve) => {
      resolveImport = resolve;
    }),
  );
  const { result } = renderHook(() => useSavedMapItems());

  let importPromise!: Promise<unknown>;
  act(() => {
    importPromise = result.current.guestImport!.importAll();
  });
  mocks.auth.user = { uid: "builder-2" };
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
  mocks.auth.user = { uid: "builder-1" };
  mocks.importGuestSaves
    .mockResolvedValueOnce({
      imported: ids.slice(0, 100),
      alreadySaved: [],
      unavailable: [],
    })
    .mockRejectedValueOnce(new Error("Network unavailable"));
  const { result } = renderHook(() => useSavedMapItems());

  let outcome;
  await act(async () => {
    outcome = await result.current.guestImport?.importAll();
  });

  expect(mocks.importGuestSaves).toHaveBeenNthCalledWith(
    1,
    ids.slice(0, 100),
    "builder-1",
  );
  expect(mocks.importGuestSaves).toHaveBeenNthCalledWith(
    2,
    ["event:100"],
    "builder-1",
  );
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
      window.localStorage.getItem("buffalo-projects:public-map:saved:v1")!,
    ),
  ).toEqual({ version: 1, ids: ["event:100"] });
});
