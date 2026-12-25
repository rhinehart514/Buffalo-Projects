import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Changelog } from "./Changelog";
import { SidebarNews } from "./WhatsNew";

describe("the sidebar's foot", () => {
  it("offers What's new and Feedback, and counts no days", () => {
    render(<SidebarNews />);
    expect(screen.getByRole("button", { name: /What's new/u })).toBeVisible();
    expect(screen.getByRole("button", { name: /Feedback/u })).toBeVisible();
    expect(screen.queryByText(/daily|\bday \d/iu)).not.toBeInTheDocument();
  });
});

describe("the change log", () => {
  it("lists every change with what it does and where to open it", () => {
    render(<Changelog today="2027-02-01" />);
    expect(
      screen.getByRole("heading", { level: 1, name: "What’s new" }),
    ).toBeInTheDocument();
    const board = screen.getByText("The board").closest("li");
    expect(board).not.toBeNull();
    expect(
      within(board as HTMLElement).getByRole("link", {
        name: "Open your board",
      }),
    ).toHaveAttribute("href", "/projects");
    expect(screen.queryByText(/in a row|missed/iu)).not.toBeInTheDocument();
  });
});
