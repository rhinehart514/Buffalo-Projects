import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AccountSection } from "../AccountSection";

function renderSection(
  overrides: Partial<React.ComponentProps<typeof AccountSection>> = {},
) {
  const props = {
    userEmail: "jordan@example.com",
    onChangeEmail: vi.fn(async () => null),
    onChangePassword: vi.fn(async () => null),
    ...overrides,
  };
  return { ...render(<AccountSection {...props} />), props };
}

describe("AccountSection", () => {
  it("exposes credentials without profile identity or publishing controls", () => {
    renderSection();

    expect(screen.getByText("jordan@example.com")).toBeInTheDocument();
    expect(screen.getByText("Password")).toBeInTheDocument();
    expect(
      screen.queryByRole("textbox", { name: "Handle" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/buffaloprojects.com\/b\//),
    ).not.toBeInTheDocument();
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
