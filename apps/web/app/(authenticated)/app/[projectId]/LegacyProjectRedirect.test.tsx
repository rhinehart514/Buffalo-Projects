import { render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { OpenLegacyProject } from "./LegacyProjectRedirect";

/** A Grid whose one repository entry is "ada/engine". */
function grid(workProjectIds: Record<string, string>) {
  return { projects: [{ fullName: "ada/engine" }], linked: [], workProjectIds };
}

function open(read: Parameters<typeof OpenLegacyProject>[0]["read"]) {
  const replace = vi.fn();
  render(<OpenLegacyProject projectId="p1" read={read} replace={replace} />);
  return replace;
}

it("opens the Grid entry a project of the viewer's was tied to", async () => {
  const read = vi.fn(async () => ({
    state: grid({ "ada/engine": "p1" }),
    own: [],
  }));
  const replace = open(read);
  await waitFor(() =>
    expect(replace).toHaveBeenCalledWith("/app/project/ada/engine"),
  );
  expect(read).toHaveBeenCalledWith(expect.any(AbortSignal));
});

it("opens a project of the viewer's that no Grid entry stands for", async () => {
  const replace = open(async () => ({ state: null, own: [{ id: "p1" }] }));
  await waitFor(() =>
    expect(replace).toHaveBeenCalledWith("/app/project/work/p1"),
  );
});

it("says the project isn’t one of yours when nothing on the Grid is it", async () => {
  const replace = open(async () => ({
    state: grid({ "ada/engine": "p2" }),
    own: [],
  }));
  expect(
    await screen.findByText(/That project isn’t one of yours/),
  ).toBeTruthy();
  expect(screen.getByRole("link", { name: "Back to projects" })).toBeTruthy();
  expect(replace).not.toHaveBeenCalled();
});

it("says the same when there is no Grid", async () => {
  const replace = open(async () => ({ state: null, own: [] }));
  expect(
    await screen.findByText(/That project isn’t one of yours/),
  ).toBeTruthy();
  expect(replace).not.toHaveBeenCalled();
});

it("says it couldn’t open, with a retry, when the read fails", async () => {
  const replace = open(async () => {
    throw new Error("Project not found");
  });
  expect(await screen.findByText("Couldn’t open that project.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  expect(replace).not.toHaveBeenCalled();
});
