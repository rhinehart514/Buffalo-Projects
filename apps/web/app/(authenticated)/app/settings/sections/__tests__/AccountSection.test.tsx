import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AccountSection } from "../AccountSection";

function makeProps() {
  const emailError: string | null = null;
  const pwdError: string | null = null;

  return {
    userEmail: "jordan@example.com",
    emailEdit: false,
    setEmailEdit: vi.fn(),
    newEmail: "",
    setNewEmail: vi.fn(),
    confirmEmail: "",
    setConfirmEmail: vi.fn(),
    emailCurrentPwd: "",
    setEmailCurrentPwd: vi.fn(),
    emailError,
    savingEmail: false,
    onChangeEmail: vi.fn(),
    pwdEdit: false,
    setPwdEdit: vi.fn(),
    currentPwd: "",
    setCurrentPwd: vi.fn(),
    newPwd: "",
    setNewPwd: vi.fn(),
    confirmPwd: "",
    setConfirmPwd: vi.fn(),
    pwdError,
    savingPwd: false,
    onChangePassword: vi.fn(),
    handleEdit: false,
    setHandleEdit: vi.fn(),
    handle: "jordan",
    setHandle: vi.fn(),
    linkedinConnected: false,
    onLinkedInToggle: vi.fn(),
    accountDirty: false,
    savingAccount: false,
    onSaveAccount: vi.fn(),
  };
}

describe("AccountSection", () => {
  it("keeps account save unavailable until there are changes and exposes the linked actions", async () => {
    const user = userEvent.setup();
    const props = makeProps();

    render(<AccountSection {...props} />);

    expect(screen.getByText("jordan@example.com")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Save account changes" }),
    ).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Connect" }));
    expect(props.onLinkedInToggle).toHaveBeenCalledOnce();

    const openPage = screen.getByRole("link", { name: "Open page" });
    expect(openPage).toHaveAttribute("href", "/b/jordan");
  });

  it("opens the email editor, preserves password confirmation fields, and submits the update", async () => {
    const user = userEvent.setup();
    const props = makeProps();
    props.emailEdit = true;
    props.emailError = "The current password is incorrect.";
    props.emailCurrentPwd = "old-password";

    render(<AccountSection {...props} />);

    expect(screen.getByPlaceholderText("New email")).toHaveValue("");
    expect(screen.getByPlaceholderText("Current password")).toHaveValue(
      "old-password",
    );
    expect(
      screen.getByText("The current password is incorrect."),
    ).toBeInTheDocument();

    await user.type(
      screen.getByPlaceholderText("New email"),
      "new@example.com",
    );
    await user.type(
      screen.getByPlaceholderText("Confirm new email"),
      "new@example.com",
    );
    await user.click(screen.getByRole("button", { name: "Update email" }));

    expect(props.setNewEmail).toHaveBeenCalled();
    expect(props.setConfirmEmail).toHaveBeenCalled();
    expect(props.onChangeEmail).toHaveBeenCalledOnce();
  });

  it("communicates password loading and handle validation states", () => {
    const props = makeProps();
    props.pwdEdit = true;
    props.savingPwd = true;
    props.handleEdit = true;
    props.handle = "ab";

    render(<AccountSection {...props} />);

    expect(screen.getByRole("button", { name: "Updating..." })).toBeDisabled();
    expect(screen.getByLabelText("Handle too short")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Current")).toBeInTheDocument();
    expect(
      screen.getByText("8+ characters, 1 uppercase, 1 number."),
    ).toBeVisible();
  });

  it("normalizes the public handle link while showing the entered value", () => {
    const props = makeProps();
    props.handle = "  jordan  ";
    props.accountDirty = true;

    render(<AccountSection {...props} />);

    expect(screen.getByRole("link", { name: "Open page" })).toHaveAttribute(
      "href",
      "/b/jordan",
    );
    expect(screen.getByText("Handle").parentElement).toHaveTextContent(
      "buffaloprojects.com/b/ jordan",
    );
    expect(
      screen.getByRole("button", { name: "Save account changes" }),
    ).toBeEnabled();
  });
});
