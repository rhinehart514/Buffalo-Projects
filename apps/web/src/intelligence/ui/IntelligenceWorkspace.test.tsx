// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { emptyWorkspace } from "../workspace";
import { fixtureTime } from "../tests/fixtures";

const session = vi.hoisted(() => ({ uid: "first-owner", request: vi.fn() }));
vi.mock("@/stores/authStore", () => ({
  useAuthStore: (selector: (state: { user: { uid: string } }) => string) =>
    selector({ user: { uid: session.uid } }),
}));
vi.mock("@/building/ui/client", () => ({ buildingRequest: session.request }));
import { IntelligenceWorkspace } from "./IntelligenceWorkspace";

afterEach(() => {
  cleanup();
  session.request.mockReset();
});
describe("private workspace session isolation", () => {
  it("does not show a delayed export belonging to the previous signed-in account", async () => {
    session.uid = "first-owner";
    let resolveExport!: (value: unknown) => void;
    const exportResult = new Promise((resolve) => {
      resolveExport = resolve;
    });
    session.request.mockImplementation((path: string) =>
      path.endsWith("/export")
        ? exportResult
        : Promise.resolve({
            workspace: emptyWorkspace(session.uid, fixtureTime),
            items: [],
            privacy: "Private",
          }),
    );
    const rendered = render(<IntelligenceWorkspace />);
    await screen.findByRole("button", { name: "Export retained data" });
    fireEvent.click(
      screen.getByRole("button", { name: "Export retained data" }),
    );
    session.uid = "second-owner";
    rendered.rerender(<IntelligenceWorkspace />);
    await waitFor(() =>
      expect(screen.queryByText("Loading your private context…")).toBeNull(),
    );
    await act(async () => {
      resolveExport({
        exportedAt: fixtureTime.toISOString(),
        workspace: emptyWorkspace("first-owner", fixtureTime),
        scope: "Previous account",
      });
      await exportResult;
    });
    expect(
      screen.queryByRole("textbox", {
        name: "Your private intelligence export",
      }),
    ).toBeNull();
  });
});
