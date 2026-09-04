import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { LivingScore } from "./LivingScore";

describe("LivingScore", () => {
  it("moves from ephemeral intent through a deliberately retained Project", async () => {
    const user = userEvent.setup();
    render(<LivingScore />);

    expect(
      screen.getByRole("heading", { name: "What are you trying to move?" }),
    ).toBeVisible();
    expect(screen.getByText("Not retained")).toBeVisible();

    await user.click(
      screen.getByRole("button", { name: "Compile local paths" }),
    );
    expect(
      screen.getByRole("heading", {
        name: "Three paths could move this work.",
      }),
    ).toBeVisible();

    await user.click(
      screen.getByRole("button", { name: "Northline Hardware Voucher" }),
    );
    expect(
      screen.getByRole("heading", { name: "Northline Hardware Voucher" }),
    ).toBeVisible();
    expect(screen.getByText(/Northline controls eligibility/i)).toBeVisible();

    await user.click(
      screen.getByRole("button", {
        name: "Keep this path with the Project",
      }),
    );
    expect(
      screen.getByRole("heading", {
        name: "A deadline moved. Your next move changed.",
      }),
    ).toBeVisible();
    expect(screen.getByText("Application now closes Sep 26.")).toBeVisible();
  });

  it("uses four state buttons rather than tabs or a dashboard navigation", () => {
    render(<LivingScore />);

    expect(screen.getByRole("button", { name: "01: Intent" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.getByRole("navigation", { name: "Living Score states" }),
    ).toBeVisible();
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
  });

  it("reports Project progress without claiming a Result", async () => {
    const user = userEvent.setup();
    render(<LivingScore />);

    await user.click(
      screen.getByRole("button", { name: "04: Project return" }),
    );
    await user.click(screen.getByRole("radio", { name: "Stuck" }));

    expect(screen.getByText(/ask what is blocking the work/i)).toBeVisible();
    expect(
      screen.queryByText(/does not claim an independently observed Result/i),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Nothing here is public/i)).toBeVisible();
  });
});
