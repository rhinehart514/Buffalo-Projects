import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { AiSearchOptions } from "./AiSearchOptions";

describe("AiSearchOptions", () => {
  it("interprets an ambiguous search without asking the person to choose", async () => {
    const user = userEvent.setup();
    render(<AiSearchOptions />);

    expect(screen.getByText("176 results")).toBeInTheDocument();
    expect(
      screen.getByText("Remote jobs and online events"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Remote jobs" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Change search" }));
    expect(
      screen.getByRole("textbox", {
        name: "Search Buffalo jobs and events",
      }),
    ).toHaveFocus();
  });

  it("takes a specific search directly to interpreted results", async () => {
    const user = userEvent.setup();
    render(<AiSearchOptions />);

    const search = screen.getByRole("textbox", {
      name: "Search Buffalo jobs and events",
    });
    await user.clear(search);
    await user.type(search, "design events this week");
    await user.click(screen.getByRole("button", { name: "Search" }));

    expect(screen.getByText("12 events")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Online events" }),
    ).not.toBeInTheDocument();
  });
});
