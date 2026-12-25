import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { z } from "zod";

import { useAddedAcross } from "./addedClient";

import type { AddedItem } from "@/projectRecord/added";
import * as client from "@/services/http/clientRequest";
import { forgetOwnerReads, peekOwnerRead } from "@/stores/ownerReads";

const item: AddedItem = {
  path: "/funding/soon",
  kind: "funding",
  title: "Soon Grant",
  organization: "Fixture Fund",
  date: null,
  detail: null,
  addedAt: "2026-12-10T00:00:00.000Z",
  state: "open",
};
const bodySchema = z.object({ projectIds: z.array(z.string()) });
const some = (count: number) =>
  Array.from({ length: count }, (_, n) => `p${n}`);

/** Every project asked for, answered with one thing, except those left out. */
let leftOut: string[] = [];
const asked: string[][] = [];

beforeEach(() => {
  asked.length = 0;
  leftOut = [];
  vi.spyOn(client, "clientRequest").mockImplementation(async (url, init) => {
    expect(url).toBe("/api/projects/added");
    const { projectIds } = bodySchema.parse(JSON.parse(String(init?.body)));
    asked.push(projectIds);
    return {
      added: Object.fromEntries(
        projectIds
          .filter((id) => !leftOut.includes(id))
          .map((id) => [id, [item]]),
      ),
    };
  });
});
afterEach(() => {
  forgetOwnerReads();
  vi.restoreAllMocks();
});

it("asks once for every project, and again only past 200", async () => {
  const ids = some(250);
  const { result } = renderHook(() => useAddedAcross("u1", ids));
  await waitFor(() => expect(result.current).not.toBeNull());
  expect(Object.keys(result.current ?? {})).toHaveLength(250);
  expect(result.current?.["p249"]).toEqual([item]);
  expect(asked.map((ids) => ids.length)).toEqual([200, 50]);
});

it("asks again only for a project not held yet", async () => {
  const { result, rerender } = renderHook(
    ({ ids }) => useAddedAcross("u1", ids),
    { initialProps: { ids: some(3) } },
  );
  await waitFor(() => expect(result.current).not.toBeNull());
  rerender({ ids: some(4) });
  await waitFor(() => expect(result.current).not.toBeNull());
  expect(asked).toEqual([some(3), ["p3"]]);
});

it("shows the rest when one is left out, and marks only that one unread", async () => {
  leftOut = ["p1"];
  const ids = some(3);
  const { result } = renderHook(() => useAddedAcross("u1", ids));
  await waitFor(() => expect(result.current).not.toBeNull());
  expect(result.current).toEqual({ p0: [item], p1: [], p2: [item] });
  // Its own page still says it didn't load, rather than showing nothing added.
  expect(peekOwnerRead("u1", "added:p1").error).toBeTruthy();
  expect(peekOwnerRead("u1", "added:p0").error).toBeNull();
});

it("lets go of its room when the request fails", async () => {
  vi.mocked(client.clientRequest).mockRejectedValue(new Error("offline"));
  const ids = some(3);
  const { result } = renderHook(() => useAddedAcross("u1", ids));
  await waitFor(() =>
    expect(result.current).toEqual({ p0: [], p1: [], p2: [] }),
  );
});
