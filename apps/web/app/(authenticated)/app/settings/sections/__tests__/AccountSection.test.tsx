import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AccountSection } from "../AccountSection";

function renderSection(
  overrides: Partial<React.ComponentProps<typeof AccountSection>> = {},
) {
  const props = {
    userEmail: "jordan@example.com",
    initialHandle: "jordan",
    onChangeEmail: vi.fn(async () => null),
    onChangePassword: vi.fn(async () => null),
    onSaveHandle: vi.fn(async () => true),
    ...overrides,
  };
  return { ...render(<AccountSection {...props} />), props };
}

describe("AccountSection", () => {
  it("owns its editor state while exposing only account actions", async () => {
    const user = userEvent.setup();
    const { props } = renderSection();

    expect(screen.getByText("jordan@example.com")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Save account changes" }),
    ).toBeDisabled();
    expect(screen.getByRole("link", { name: "Open page" })).toHaveAttribute(
      "href",
      "/b/jordan",
    );

    await user.click(screen.getAllByRole("button", { name: "Change" })[1]!);
    const handle = screen.getByRole("textbox", { name: "Handle" });
    await user.clear(handle);
    await user.type(handle, "jordan-new");
    await user.click(
      screen.getByRole("button", { name: "Save account changes" }),
    );

    expect(props.onSaveHandle).toHaveBeenCalledWith("jordan-new");
    expect(
      screen.getByRole("button", { name: "Save account changes" }),
    ).toBeDisabled();
  });

  it("validates email locally and sends one complete change request", async () => {
    const user = userEvent.setup();
    const { props } = renderSection();

    await user.click(screen.getAllByRole("button", { name: "Change" })[0]!);
    await user.type(
      screen.getByRole("textbox", { name: "New email" }),
      "new@example.com",
    );
    await user.click(screen.getByRole("button", { name: "Update email" }));
    expect(screen.getByText("Emails do not match.")).toBeInTheDocument();
    expect(props.onChangeEmail).not.toHaveBeenCalled();

    await user.type(
      screen.getByRole("textbox", { name: "Confirm new email" }),
      "new@example.com",
    );
    await user.type(
      screen.getByLabelText("Current password for email change"),
      "old-password",
    );
    await user.click(screen.getByRole("button", { name: "Update email" }));

    expect(props.onChangeEmail).toHaveBeenCalledWith({
      newEmail: "new@example.com",
      currentPassword: "old-password",
    });
    expect(
      screen.queryByRole("textbox", { name: "New email" }),
    ).not.toBeInTheDocument();
  });

  it("keeps a failed credential request editable and visible", async () => {
    const user = userEvent.setup();
    renderSection({
      onChangePassword: vi.fn(async () => "Incorrect current password."),
    });

    await user.click(screen.getByRole("button", { name: "Update password" }));
    await user.type(screen.getByLabelText("Current password"), "wrong");
    await user.type(screen.getByLabelText("New password"), "StrongPass1");
    await user.type(
      screen.getByLabelText("Confirm new password"),
      "StrongPass1",
    );
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(
      await screen.findByText("Incorrect current password."),
    ).toBeVisible();
    expect(screen.getByLabelText("New password")).toHaveValue("StrongPass1");
  });
});
