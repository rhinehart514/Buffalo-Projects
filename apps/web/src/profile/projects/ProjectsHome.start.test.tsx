import { act, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import * as ownerActions from "@/profile/public/record/ownerActions";
import * as ownerClient from "@/profile/public/record/ownerClient";
import { useAuthStore } from "@/stores/authStore";
import { NextRouterFrame } from "@/test/NextRouterFrame";
import { mockUser } from "@/test/setup/firebase-mocks";

import { ProjectsHome } from "./ProjectsHome";
import type { Around } from "./around";

afterEach(() => {
  act(() => useAuthStore.setState({ user: null, initialized: false }));
  window.history.replaceState(null, "", "/");
});

const around: Around = {
  night: null,
  deadlines: [],
  openPrograms: 0,
  mentors: [],
  jobs: null,
};

it("takes the words out of the address before saving them, so a new page can't save them for someone else", async () => {
  vi.spyOn(ownerClient, "ownerToken").mockResolvedValue("ana-token");
  const addresses: string[] = [];
  const keep = vi
    .spyOn(ownerActions, "keepYourProject")
    .mockImplementation(async () => {
      addresses.push(window.location.pathname + window.location.search);
      return { ok: false, error: "Couldn’t keep it." };
    });
  window.history.replaceState(null, "", "/projects?start=Zebra+kiln+plan");
  useAuthStore.setState({
    user: { ...mockUser, uid: "ana", email: "ana@example.test" },
    initialized: true,
  });
  render(
    <NextRouterFrame pathname="/projects">
      <ProjectsHome
        around={around}
        today="2026-12-25"
        start="Zebra kiln plan"
        keep=""
        add=""
      />
    </NextRouterFrame>,
  );
  await waitFor(() =>
    expect(keep).toHaveBeenCalledWith("ana-token", "Zebra kiln plan"),
  );
  expect(addresses).toEqual(["/projects"]);
});
