import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { NewProjectModal } from "./NewProjectModal";

vi.mock("@/components/SmartProjectInput", () => ({
  SmartProjectInput: () => <input aria-label="Describe your work" />,
}));

describe("NewProjectModal", () => {
  it("closes with Escape and restores focus to the previously focused control", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const trigger = document.createElement("button");
    trigger.textContent = "Add work";
    document.body.append(trigger);
    trigger.focus();

    const { rerender } = render(
      <NewProjectModal
        open
        onClose={onClose}
        onCreated={vi.fn()}
        finalFocus={trigger}
      />,
    );

    expect(screen.getByRole("dialog", { name: "Add work" })).toBeVisible();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();

    rerender(
      <NewProjectModal
        open={false}
        onClose={onClose}
        onCreated={vi.fn()}
        finalFocus={trigger}
      />,
    );
    await waitFor(() => expect(trigger).toHaveFocus());
    trigger.remove();
  });
});
