import { act, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import * as ownerClient from "./public/record/ownerClient";
import { HandoffScreen } from "./public/record/HandoffScreen";
import type { ShellYours } from "./yourProjects";
import { useShellYours, useShellYoursStore } from "./yourProjectsStore";

import { useSavedOccupations } from "@/citations/useSavedOccupations";
import type { User } from "@/domain/authUser";
import * as client from "@/services/http/clientRequest";
import { useAuthStore } from "@/stores/authStore";
import { forgetOwnerReads } from "@/stores/ownerReads";

/*
 * Someone else signs in without anyone signing out (another tab did it). From
 * that moment nothing of the last person's may show, even while the new
 * person's own reads are slow or fail.
 */

const never = () => new Promise<never>(() => undefined);

function person(uid: string): User {
  return {
    uid,
    email: null,
    displayName: null,
    photoURL: null,
    emailVerified: true,
  };
}
const signIn = (uid: string | null) =>
  act(() =>
    useAuthStore.setState({
      user: uid ? person(uid) : null,
      initialized: true,
      loading: false,
    }),
  );

const yoursOf = (name: string): ShellYours => ({
  name,
  projects: [
    {
      id: name,
      name: `${name}'s kiln`,
      path: `/b/${name}/kiln`,
      stage: "building",
      picture: null,
      week: [],
      quiet: false,
    },
  ],
  sourced: true,
  strip: [],
  daysWorked: 3,
  pace: null,
});

beforeEach(() => {
  vi.spyOn(ownerClient, "ownerToken").mockImplementation(never);
  useAuthStore.setState({ initialize: async () => undefined });
});
afterEach(async () => {
  await signIn(null);
  forgetOwnerReads();
  window.sessionStorage.clear();
});

it("empties the sidebar and menu of the last person's projects at once", async () => {
  await signIn("ana");
  const { result } = renderHook(() => useShellYours());
  await act(() => useShellYoursStore.setState({ yours: yoursOf("ana") }));
  expect(result.current?.projects[0]?.name).toBe("ana's kiln");
  await signIn("bo");
  expect(result.current).toBeNull();
});

it("paints what this tab kept for the new person, never the last one's", async () => {
  window.sessionStorage.setItem(
    "bp-shell-yours",
    JSON.stringify({ uid: "bo", yours: yoursOf("bo") }),
  );
  await signIn("ana");
  const { result } = renderHook(() => useShellYours());
  await act(() => useShellYoursStore.setState({ yours: yoursOf("ana") }));
  await signIn("bo");
  expect(result.current?.name).toBe("bo");
});

it("drops the last person's saved occupations, even when the next read fails", async () => {
  const view = {
    occupations: [{ code: "51-4041", title: "Machinists", savedAt: "" }],
  };
  const request = vi.fn().mockResolvedValueOnce(view);
  await signIn("ana");
  const { result } = renderHook(() => useSavedOccupations(request));
  await act(async () => undefined);
  expect(result.current.occupations).toEqual(view.occupations);
  request.mockRejectedValue(new Error("Offline"));
  await signIn("bo");
  await act(async () => undefined);
  expect(result.current.occupations).toBeNull();
});

it("closes a handoff the last person had open", async () => {
  const at = "2026-12-20T12:00:00Z";
  const party = { kind: "person", id: "ana" };
  vi.spyOn(client, "authorizedRequest").mockResolvedValueOnce(
    Response.json({
      handoff: {
        id: "h1",
        projectId: "p1",
        projectName: "Kiln",
        projectPath: null,
        ask: "Glaze the test tiles",
        detail: null,
        url: null,
        needsPerson: false,
        from: party,
        to: party,
        state: "submitted",
        turn: "yours",
        history: [{ at, by: party, state: "submitted", note: null }],
        artifacts: [],
        consent: null,
        closesWhen: null,
        people: {},
        createdAt: at,
        updatedAt: at,
      },
    }),
  );
  await signIn("ana");
  render(<HandoffScreen handoffId="h1" />);
  expect(await screen.findByText("Glaze the test tiles")).toBeInTheDocument();
  vi.spyOn(client, "authorizedRequest").mockImplementation(never);
  await signIn("bo");
  expect(screen.queryByText("Glaze the test tiles")).toBeNull();
});
