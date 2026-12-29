import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { YoursStrip } from "./ShellYours";

import {
  createShellYoursStore,
  useShellYoursStore,
} from "@/profile/yourProjectsStore";
import { readingsKey } from "@/profile/ownerData";
import { readingsFrom } from "@/projectRecord/readings";
import { useAuthStore } from "@/stores/authStore";
import { forgetOwnerReads, readOwner } from "@/stores/ownerReads";

const signIn = (uid: string | null) =>
  useAuthStore.setState({
    user: uid
      ? {
          uid,
          email: null,
          displayName: null,
          photoURL: null,
          emailVerified: true,
        }
      : null,
    initialized: true,
  });

const READ = {
  ...readingsFrom([], [], new Date()),
  connected: ["repo" as const],
};
let online = false;
/** The sidebar's reads: the projects arrive, their readings only online. */
const store = createShellYoursStore({
  fetchYourProjects: async () => ({
    name: "Ada",
    projects: [
      {
        project: {
          id: "kiln",
          name: "Kiln",
          path: "/b/ada/kiln",
          stage: "building",
          picture: null,
        },
      },
    ],
  }),
  readReadings: async (uid, ids) => {
    for (const id of ids) {
      await readOwner(uid, readingsKey(id), async () => {
        if (!online) {
          throw new Error("Offline");
        }
        return READ;
      });
    }
  },
});
const real = useShellYoursStore.getState().refresh;

afterEach(() => {
  act(() => {
    signIn(null);
    forgetOwnerReads();
  });
  useShellYoursStore.setState({ yours: null, refresh: real });
  window.sessionStorage.clear();
});

async function openMenu() {
  const view = render(<YoursStrip />);
  await act(async () => undefined);
  await vi.waitFor(() =>
    expect(useShellYoursStore.getState().yours).not.toBeNull(),
  );
  return view;
}
const ask = () => screen.queryByRole("link", { name: /Connect GitHub/u });

/** The page's one store, reading through the fake above. */
function begin() {
  online = false;
  signIn("ada");
  useShellYoursStore.setState({
    yours: null,
    refresh: async () => {
      await store.getState().refresh();
      useShellYoursStore.setState({ yours: store.getState().yours });
    },
  });
}

it("never asks someone connected to connect after a failed read, and recovers once back online", async () => {
  begin();
  await openMenu();
  expect(ask()).toBeNull();
  online = true;
  await act(async () => {
    window.dispatchEvent(new Event("online"));
  });
  expect(await screen.findByText(/of 28 days worked/u)).toBeInTheDocument();
});

it("reads again when the menu is next opened", async () => {
  begin();
  const view = await openMenu();
  view.unmount();
  online = true;
  render(<YoursStrip />);
  expect(await screen.findByText(/of 28 days worked/u)).toBeInTheDocument();
});
