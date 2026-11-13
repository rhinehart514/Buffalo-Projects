import { render, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { OpenLegacyProject } from "./LegacyProjectRedirect";

function open(read: Parameters<typeof OpenLegacyProject>[0]["read"]) {
  const replace = vi.fn();
  render(<OpenLegacyProject projectId="p1" read={read} replace={replace} />);
  return replace;
}

it("opens the repository page of a project the viewer may read", async () => {
  const read = vi.fn(async () => ({
    githubRepoUrl: "https://github.com/ada/engine",
  }));
  const replace = open(read);
  await waitFor(() =>
    expect(replace).toHaveBeenCalledWith("/app/project/ada/engine"),
  );
  expect(read).toHaveBeenCalledWith("p1", expect.any(AbortSignal));
});

it("goes to Projects when the project has no repository", async () => {
  const replace = open(async () => ({}));
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/app"));
});

it("goes to Projects when there is no such project", async () => {
  const replace = open(async () => null);
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/app"));
});

it("goes to Projects when the viewer may not read it", async () => {
  const replace = open(async () => {
    throw new Error("Project not found");
  });
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/app"));
});
