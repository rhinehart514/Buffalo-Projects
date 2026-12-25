import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { readingsKey } from "@/profile/ownerData";
import { forgetOwnerReads, writeOwner } from "@/stores/ownerReads";
import {
  createShellYoursStore,
  type ShellProjectsRead,
} from "./yourProjectsStore";

import { useAuthStore } from "@/stores/authStore";

const YOURS: ShellProjectsRead = {
  name: "Ada",
  projects: [
    {
      project: {
        id: "one",
        name: "Project one",
        path: "/b/ada/one",
        stage: "building",
        picture: null,
      },
    },
  ],
};
/** What the sidebar reads of a project's readings. */
const READINGS = {
  measures: { days: [0, 1, 1] },
  connected: ["github"],
  quiet: false,
};

beforeEach(() => {
  forgetOwnerReads();
  // SAFETY: the sidebar reads only who is signed in from the auth store.
  useAuthStore.setState({ user: { uid: "ada" } } as never);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it("draws the sidebar from the reads the pages share, asking for each once", async () => {
  const fetchYourProjects = vi.fn(() => Promise.resolve(YOURS));
  const readReadings = vi.fn((uid: string, ids: readonly string[]) => {
    ids.forEach((id) => writeOwner(uid, readingsKey(id), READINGS));
    return Promise.resolve();
  });
  const store = createShellYoursStore({ fetchYourProjects, readReadings });

  await store.getState().refresh();

  const yours = store.getState().yours;
  expect(yours?.name).toBe("Ada");
  expect(yours?.projects.map((each) => each.name)).toEqual(["Project one"]);
  expect(yours?.projects[0]?.week?.slice(-2)).toEqual([1, 1]);
  expect(yours?.sourced).toBe(true);

  // A page that opens next finds both still fresh: nothing is asked twice.
  await store.getState().refresh();
  expect(fetchYourProjects).toHaveBeenCalledTimes(1);
  expect(readReadings).toHaveBeenCalledTimes(1);
});

it("keeps the card waiting when your projects cannot be read", async () => {
  const readReadings = vi.fn(() => Promise.resolve());
  const store = createShellYoursStore({
    fetchYourProjects: () => Promise.reject(new Error("No.")),
    readReadings,
  });

  await store.getState().refresh();

  expect(store.getState().yours).toBeNull();
  expect(readReadings).not.toHaveBeenCalled();
});

it("reads the projects without their days where no days show, and never says there were none", async () => {
  const tab = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => tab.get(key) ?? null,
    setItem: (key: string, value: string) => void tab.set(key, value),
    removeItem: (key: string) => void tab.delete(key),
  });
  const fetchYourProjects = vi.fn(() => Promise.resolve(YOURS));
  const readReadings = vi.fn((uid: string, ids: readonly string[]) => {
    ids.forEach((id) => writeOwner(uid, readingsKey(id), READINGS));
    return Promise.resolve();
  });
  const store = createShellYoursStore({ fetchYourProjects, readReadings });

  await store.getState().refresh({ days: false });

  expect(readReadings).not.toHaveBeenCalled();
  expect(store.getState().yours?.projects).toHaveLength(1);
  // Null, not false: the strip must not ask for a source it may already have.
  expect(store.getState().yours?.sourced).toBeNull();
  expect(store.getState().yours?.projects[0]?.week).toBeNull();

  await store.getState().refresh();

  expect(readReadings).toHaveBeenCalledTimes(1);
  expect(store.getState().yours?.sourced).toBe(true);
  expect(store.getState().yours?.daysWorked).toBe(2);

  // Read light again (a phone's next page): the strip and rows keep their last days.
  await store.getState().refresh({ days: false });
  expect(readReadings).toHaveBeenCalledTimes(1);
  expect(store.getState().yours?.daysWorked).toBe(2);
  expect(store.getState().yours?.projects[0]?.week?.slice(-2)).toEqual([1, 1]);
});
