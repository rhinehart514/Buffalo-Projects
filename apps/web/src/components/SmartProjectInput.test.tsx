import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SmartProjectInput } from "./SmartProjectInput";

vi.mock("@/lib/http/getIdToken", () => ({ getIdToken: async () => "test-token" }));
vi.mock("@/services/firebase", () => ({ storage: null }));
afterEach(() => vi.unstubAllGlobals());

describe("project creation review", () => {
  it("replaces the continuation label while loading", async () => {
    let resolveRequest!: (response: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveRequest = resolve;
          }),
      ),
    );
    render(<SmartProjectInput />);
    const user = userEvent.setup();

    await user.type(
      screen.getByRole("textbox", {
        name: "Describe your work or paste a link",
      }),
      "A shared workshop",
    );
    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect(screen.getByRole("button", { name: "Loading" })).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: "Continue" }),
    ).not.toBeInTheDocument();

    resolveRequest(
      Response.json({
        artifact: {
          type: "text",
          title: "Shared workshop",
          description: "",
        },
      }),
    );
    await screen.findByRole("textbox", { name: "Project name" });
  });

  it("reviews before saving, preserves corrections after a failure, and opens only after creation", async () => {
    const onCreated = vi.fn();
    const requests: { url: string; body: unknown }[] = [];
    let failed = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        requests.push({
          url,
          body: init?.body ? JSON.parse(String(init.body)) : null,
        });
        if (url === "/api/artifacts/parse") {
          return Response.json({
            artifact: {
              type: "text",
              title: "Storefront studio",
              description: "A shared workshop.",
            },
          });
        }
        if (url === "/api/builder/projects" && !failed) {
          failed = true;
          return new Response(null, { status: 500 });
        }
        return Response.json(
          url === "/api/builder/projects" ? { project: { id: "studio" } } : {},
        );
      }),
    );
    render(<SmartProjectInput onCreated={onCreated} />);
    const user = userEvent.setup();
    await user.type(
      screen.getByRole("textbox", {
        name: "Describe your work or paste a link",
      }),
      "A shared workshop in an empty storefront",
    );
    await user.click(screen.getByRole("button", { name: "Continue" }));
    const name = await screen.findByRole("textbox", { name: "Project name" });
    expect(requests.map((request) => request.url)).toEqual([
      "/api/artifacts/parse",
    ]);
    fireEvent.change(name, { target: { value: "Main Street workshop" } });
    await user.click(
      screen.getByRole("button", { name: "Create private project" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't create the project",
    );
    expect(name).toHaveValue("Main Street workshop");
    expect(onCreated).not.toHaveBeenCalled();
    await user.click(
      screen.getByRole("button", { name: "Create private project" }),
    );
    await screen.findByRole("button", { name: "Open project" });
    expect(onCreated).not.toHaveBeenCalled();
    expect(
      requests
        .filter((request) => request.url === "/api/builder/projects")
        .at(-1)?.body,
    ).toMatchObject({ title: "Main Street workshop", privacy: "private" });
    await user.click(screen.getByRole("button", { name: "Open project" }));
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith("studio"));
  });
  it("keeps a typed name and description intact without sending them for parsing", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    render(
      <SmartProjectInput
        initialValue={"Main Street workshop\nA shared woodshop for neighbors."}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("textbox", { name: "Project name" })).toHaveValue(
      "Main Street workshop",
    );
    expect(screen.getByLabelText(/Description/)).toHaveValue(
      "A shared woodshop for neighbors.",
    );
    expect(fetcher).not.toHaveBeenCalled();
  });
});
