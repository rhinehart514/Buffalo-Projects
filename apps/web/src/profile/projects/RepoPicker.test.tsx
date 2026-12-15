import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { addLabel, RepoPicker, SHOWN } from "./RepoPicker";

import type { RepoCandidate } from "@/projectRecord/store";

const repo = (name: string, commits30d: number | null = 3): RepoCandidate => ({
  fullName: `ana/${name}`,
  name,
  url: `https://github.com/ana/${name}`,
  commits30d,
  pushedAt: null,
});
const many = (count: number) =>
  Array.from({ length: count }, (_, index) => repo(`repo-${index + 1}`));

describe("picking repositories to add", () => {
  it("names the count", () => {
    expect(addLabel(0)).toBe("Add projects");
    expect(addLabel(1)).toBe("Add 1 project");
    expect(addLabel(7)).toBe("Add 7 projects");
  });

  it("starts every repository ticked on a first sitting, and the count follows each untick", async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(
      <RepoPicker
        candidates={many(9)}
        startTicked
        adding={null}
        onAdd={onAdd}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Add 9 projects" }),
    ).toBeEnabled();
    await user.click(screen.getByRole("checkbox", { name: "repo-2" }));
    await user.click(screen.getByRole("checkbox", { name: "repo-5" }));
    const add = screen.getByRole("button", { name: "Add 7 projects" });
    await user.click(add);
    expect(onAdd).toHaveBeenCalledWith(
      [
        "repo-1",
        "repo-3",
        "repo-4",
        "repo-6",
        "repo-7",
        "repo-8",
        "repo-9",
      ].map((name) => `ana/${name}`),
    );
  });

  it("starts nothing ticked otherwise, and adds nothing until one is", async () => {
    const user = userEvent.setup();
    render(
      <RepoPicker
        candidates={many(3)}
        startTicked={false}
        adding={null}
        onAdd={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Add projects" })).toBeDisabled();
    await user.click(screen.getByRole("checkbox", { name: "repo-3" }));
    expect(screen.getByRole("button", { name: "Add 1 project" })).toBeEnabled();
  });

  it("shows the busiest twenty of a large account, ticks only those, and the rest on Show all", async () => {
    const user = userEvent.setup();
    render(
      <RepoPicker
        candidates={many(45)}
        startTicked
        adding={null}
        onAdd={vi.fn()}
      />,
    );
    // The tally plus one box per repository shown.
    expect(screen.getAllByRole("checkbox")).toHaveLength(SHOWN + 1);
    expect(
      screen.getByRole("button", { name: `Add ${SHOWN} projects` }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show all 45" }));
    expect(screen.getAllByRole("checkbox")).toHaveLength(46);
    expect(
      screen.getByRole("button", { name: "Add 45 projects" }),
    ).toBeInTheDocument();
  });

  it("unticks and ticks every shown repository from the tally", async () => {
    const user = userEvent.setup();
    render(
      <RepoPicker
        candidates={many(4)}
        startTicked
        adding={null}
        onAdd={vi.fn()}
      />,
    );
    await user.click(screen.getByRole("checkbox", { name: "All 4 ticked" }));
    expect(screen.getByRole("button", { name: "Add projects" })).toBeDisabled();
    await user.click(screen.getByRole("checkbox", { name: "0 of 4 ticked" }));
    expect(
      screen.getByRole("button", { name: "Add 4 projects" }),
    ).toBeEnabled();
  });

  it("holds still while the ticked ones are read, saying how far it got", () => {
    render(
      <RepoPicker
        candidates={many(7)}
        startTicked
        adding={{ done: 2, of: 7 }}
        onAdd={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("button", { name: /Reading 3 of 7/u }),
    ).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "repo-1" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });
});
