// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { emptyWorkspace } from "../workspace";
import { fixtureTime } from "../tests/fixtures";

import { IntelligenceWorkspace } from "./IntelligenceWorkspace";

import type { authenticatedJsonRequest } from "@/lib/http/authenticatedJsonRequest";
import type { User } from "@/services/firebaseAuth";
import { useAuthStore } from "@/stores/authStore";

function signIn(uid: string) {
  // SAFETY: the workspace reads only the signed-in user's uid.
  act(() => useAuthStore.setState({ user: { uid } as User }));
}

afterEach(() => {
  cleanup();
  useAuthStore.setState({ user: null });
});
describe("private workspace session isolation", () => {
  it("does not show a delayed export belonging to the previous signed-in account", async () => {
    signIn("first-owner");
    const previousExport = {
      exportedAt: fixtureTime.toISOString(),
      workspace: emptyWorkspace("first-owner", fixtureTime),
      scope: "Previous account",
    };
    let resolveExport!: (value: typeof previousExport) => void;
    const exportResult = new Promise<typeof previousExport>((resolve) => {
      resolveExport = resolve;
    });
    // Responses pass through each caller's schema, as the real transport does.
    const send: typeof authenticatedJsonRequest = async (path, schema) =>
      schema.parse(
        path.endsWith("/export")
          ? await exportResult
          : {
              workspace: emptyWorkspace(
                useAuthStore.getState().user?.uid ?? "",
                fixtureTime,
              ),
              items: [],
              privacy: "Private",
            },
      );
    render(<IntelligenceWorkspace send={send} />);
    await screen.findByRole("button", { name: "Export retained data" });
    fireEvent.click(
      screen.getByRole("button", { name: "Export retained data" }),
    );
    signIn("second-owner");
    await waitFor(() =>
      expect(screen.queryByText("Loading your private context…")).toBeNull(),
    );
    await act(async () => {
      resolveExport(previousExport);
      await exportResult;
    });
    expect(
      screen.queryByRole("textbox", {
        name: "Your private intelligence export",
      }),
    ).toBeNull();
  });
});
