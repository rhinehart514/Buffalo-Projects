import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TakeBack } from "../TakeBack";

describe("TakeBack", () => {
  beforeEach(() => {
    global.fetch = vi.fn<typeof fetch>(async (_input, init) =>
      init?.method === "DELETE"
        ? Response.json({ success: true })
        : Response.json({
            builderName: "Maya",
            projectName: "Mural",
            authorName: "Sam",
            text: "Painted it in a week.",
          }),
    );
  });

  it("shows the witness their own words, then deletes them on one press", async () => {
    const user = userEvent.setup();
    render(<TakeBack secret="s3cret" />);

    expect(await screen.findByText("Painted it in a week.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Take it back" }));

    expect(await screen.findByText("Your vouch is gone.")).toBeVisible();
    await waitFor(() =>
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/vouch/take-back/s3cret",
        expect.objectContaining({ method: "DELETE" }),
      ),
    );
  });

  it("says there is nothing to take back for a link that matches nothing", async () => {
    global.fetch = vi.fn<typeof fetch>(async () =>
      Response.json({ reason: "not_found" }, { status: 404 }),
    );
    render(<TakeBack secret="old" />);
    expect(
      await screen.findByText("There’s nothing to take back."),
    ).toBeVisible();
  });

  it("gives a dead link a way out", async () => {
    global.fetch = vi.fn<typeof fetch>(async () =>
      Response.json({ reason: "not_found" }, { status: 404 }),
    );
    render(<TakeBack secret="old" />);
    expect(
      await screen.findByRole("link", { name: "Go to Buffalo Projects" }),
    ).toHaveAttribute("href", "/");
  });

  it("tells a failed load apart from a dead link and retries it", async () => {
    const user = userEvent.setup();
    const ok = global.fetch;
    global.fetch = vi.fn<typeof fetch>(async () => {
      throw new TypeError("Failed to fetch");
    });
    render(<TakeBack secret="s3cret" />);

    expect(
      await screen.findByText("We couldn’t load this vouch."),
    ).toBeVisible();
    expect(screen.queryByText("There’s nothing to take back.")).toBeNull();

    global.fetch = ok;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Painted it in a week.")).toBeVisible();
  });
});
