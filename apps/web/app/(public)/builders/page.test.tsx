import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { NextRouterFrame } from "@/test/NextRouterFrame";

const read = vi.hoisted(() => ({ listPublicBuilders: vi.fn() }));
// oxlint-disable-next-line anti-slop/no-module-mocking -- the directory query needs Firestore composite indexes; publicRead.test covers it
vi.mock("@/projectRecord/publicRead", () => read);

const { default: BuildersPage } = await import("./page");

async function open(search: Record<string, string> = {}) {
  render(
    <NextRouterFrame pathname="/builders">
      {await BuildersPage({ searchParams: Promise.resolve(search) })}
    </NextRouterFrame>,
  );
}

describe("/builders", () => {
  it("leads with the paste box, which checks an address", async () => {
    read.listPublicBuilders.mockResolvedValueOnce({
      builders: [],
      nextCursor: null,
    });
    await open();
    const box = screen.getByRole("textbox", {
      name: "A repository or site you made",
    });
    expect(box).toHaveAttribute("name", "address");
    expect(box.closest("form")).toHaveAttribute("action", "/check");
    expect(
      screen.getByText(
        "Paste something you made to be the first on this page.",
      ),
    ).toBeVisible();
  });

  it("lists public projects in Stage sections with who made them, and pages by the address", async () => {
    read.listPublicBuilders.mockResolvedValueOnce({
      builders: [
        {
          handle: "ada",
          name: "Ada Okafor",
          bio: "Makes tools for food trucks.",
          avatarUrl: null,
          path: "/b/ada",
          lastSourcedAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
          projects: [
            {
              id: "truckmap",
              name: "TruckMap",
              description: "",
              stage: "live",
              picture: null,
              visibility: "public",
              status: "active",
              lastSourcedAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
              path: "/b/ada/truckmap",
            },
          ],
        },
      ],
      nextCursor: "30",
    });
    await open({ cursor: "0" });
    expect(read.listPublicBuilders).toHaveBeenCalledWith(expect.anything(), {
      limit: 30,
      cursor: "0",
    });
    expect(screen.getByRole("heading", { name: "Live" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Ideas" })).toBeNull();
    expect(screen.getByRole("link", { name: /TruckMap/u })).toHaveAttribute(
      "href",
      "/b/ada/truckmap",
    );
    expect(screen.getByText("Ada Okafor")).toBeVisible();
    expect(screen.getByText("changed 2 hours ago")).toBeVisible();
    expect(screen.getByRole("link", { name: "More builders" })).toHaveAttribute(
      "href",
      "/builders?cursor=30",
    );
    expect(screen.queryByText(/asks?\b/iu)).toBeNull();
  });

  it("ignores a cursor that isn't one", async () => {
    read.listPublicBuilders.mockResolvedValueOnce({
      builders: [],
      nextCursor: null,
    });
    await open({ cursor: "../x" });
    expect(read.listPublicBuilders).toHaveBeenCalledWith(expect.anything(), {
      limit: 30,
      cursor: undefined,
    });
  });
});
