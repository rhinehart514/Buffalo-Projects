import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ObjectTheater } from "./ObjectTheater";

describe("ObjectTheater", () => {
  it("gives each object a distinct accessible stage", async () => {
    const user = userEvent.setup();
    render(<ObjectTheater />);

    expect(screen.getByRole("heading", { name: "ARCA" })).toBeVisible();
    expect(screen.getByText("ORG / ARCA")).toBeVisible();

    await user.click(screen.getByRole("button", { name: /02 Space/i }));
    expect(screen.getByRole("heading", { name: "469 Franklin" })).toBeVisible();
    expect(screen.getByText("PLACE / 469")).toBeVisible();

    await user.click(screen.getByRole("button", { name: /03 Profile edit/i }));
    expect(
      screen.getByRole("heading", {
        name: "Shape the projection, not the person.",
      }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: /Exact link/i }));
    expect(
      screen.getByText(
        "Anyone with the exact tokenized link can open this Profile.",
      ),
    ).toBeVisible();

    await user.click(screen.getByRole("button", { name: /04 Claim handoff/i }));
    expect(
      screen.getByRole("heading", { name: "Request stewardship for ARCA" }),
    ).toBeVisible();
    expect(screen.getByText("GRANT / ARCA")).toBeVisible();
  });

  it("makes the claim boundary explicit before any auth action", async () => {
    const user = userEvent.setup();
    render(<ObjectTheater />);

    await user.click(screen.getByRole("button", { name: /04 Claim handoff/i }));
    expect(screen.getByText("Edit Organization-authored facts")).toBeVisible();
    expect(
      screen.getByText("Control of Jobs, Events, people, or decisions"),
    ).toBeVisible();

    await user.click(
      screen.getByRole("button", { name: "Review the access boundary" }),
    );
    expect(
      screen.getByText(
        "Next step: sign in, then provide evidence of authority.",
      ),
    ).toBeVisible();
  });
});
