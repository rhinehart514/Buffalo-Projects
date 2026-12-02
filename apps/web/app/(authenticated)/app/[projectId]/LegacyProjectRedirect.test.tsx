import { render, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { OpenLegacyProject } from "./LegacyProjectRedirect";

function open(read: Parameters<typeof OpenLegacyProject>[0]["read"]) {
  const replace = vi.fn();
  render(<OpenLegacyProject projectId="p1" read={read} replace={replace} />);
  return replace;
}

it("opens the Grid entry a project of the viewer's was tied to", async () => {
  const read = vi.fn(async () => ({
    state: { workProjectIds: { "ada/engine": "p1" } },
  }));
  const replace = open(read);
  await waitFor(() =>
    expect(replace).toHaveBeenCalledWith("/app/project/ada/engine"),
  );
  expect(replace).toHaveBeenCalledOnce();
  expect(read).toHaveBeenCalledWith(expect.any(AbortSignal));
});

it("opens a co-owner straight on the project they co-own", async () => {
  const replace = open(async () => ({
    state: { workProjectIds: {} },
    coOwned: [{ projectId: "p1" }],
  }));
  await waitFor(() =>
    expect(replace).toHaveBeenCalledWith("/app/project/co-owned/p1"),
  );
  expect(replace).toHaveBeenCalledOnce();
});

it("goes to Projects when nothing on the Grid is that project", async () => {
  const replace = open(async () => ({
    state: { workProjectIds: { "ada/engine": "p2" } },
    coOwned: [{ projectId: "p3" }],
  }));
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/app"));
});

it("goes to Projects when there is no Grid", async () => {
  const replace = open(async () => null);
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/app"));
});

it("goes to Projects when the viewer may not read it", async () => {
  const replace = open(async () => {
    throw new Error("Project not found");
  });
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/app"));
});
