import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { forgetCohortMembership, useCohortRoom } from "./useCohortMembership";

import { useAuthStore } from "@/stores/authStore";

beforeEach(() => {
  forgetCohortMembership();
  useAuthStore.setState({
    user: {
      uid: "member",
      email: "member@example.com",
      displayName: null,
      photoURL: null,
      emailVerified: true,
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it("refreshes mounted consumers after signup with one shared request", async () => {
  const fetchRoom = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ joined: false, members: 3 }))
    .mockResolvedValueOnce(Response.json({ joined: true, members: 4 }));
  vi.stubGlobal("fetch", fetchRoom);
  const first = renderHook(useCohortRoom);
  const second = renderHook(useCohortRoom);
  await waitFor(() => expect(first.result.current?.joined).toBe(false));
  expect(second.result.current?.joined).toBe(false);
  expect(fetchRoom).toHaveBeenCalledTimes(1);

  act(() => forgetCohortMembership());
  await waitFor(() => {
    expect(first.result.current).toEqual({ joined: true, members: 4 });
    expect(second.result.current).toEqual({ joined: true, members: 4 });
  });
  expect(fetchRoom).toHaveBeenCalledTimes(2);
});

it("ignores an older response that arrives after membership was refreshed", async () => {
  const oldResponse = Promise.withResolvers<Response>();
  const fetchRoom = vi
    .fn()
    .mockReturnValueOnce(oldResponse.promise)
    .mockResolvedValueOnce(Response.json({ joined: true, members: 4 }));
  vi.stubGlobal("fetch", fetchRoom);
  const { result } = renderHook(useCohortRoom);
  await waitFor(() => expect(fetchRoom).toHaveBeenCalledOnce());

  act(() => forgetCohortMembership());
  await waitFor(() => expect(result.current?.joined).toBe(true));
  await act(async () => {
    oldResponse.resolve(Response.json({ joined: false, members: 3 }));
  });
  expect(result.current).toEqual({ joined: true, members: 4 });
});

it("does not evict a refreshed cache when the superseded request fails", async () => {
  const oldResponse = Promise.withResolvers<Response>();
  const fetchRoom = vi
    .fn()
    .mockReturnValueOnce(oldResponse.promise)
    .mockResolvedValue(Response.json({ joined: true, members: 4 }));
  vi.stubGlobal("fetch", fetchRoom);
  const first = renderHook(useCohortRoom);
  await waitFor(() => expect(fetchRoom).toHaveBeenCalledOnce());
  act(() => forgetCohortMembership());
  await waitFor(() => expect(first.result.current?.joined).toBe(true));
  await act(async () => oldResponse.reject(new Error("offline")));

  const second = renderHook(useCohortRoom);
  await waitFor(() => expect(second.result.current?.joined).toBe(true));
  expect(fetchRoom).toHaveBeenCalledTimes(2);
});
