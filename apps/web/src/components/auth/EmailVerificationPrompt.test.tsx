import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EmailVerificationPrompt } from "./EmailVerificationPrompt";

afterEach(() => vi.useRealTimers());

describe("EmailVerificationPrompt", () => {
  it("sends only on request and permits resend after the cooldown", async () => {
    vi.useFakeTimers();
    const actions = {
      send: vi.fn().mockResolvedValue(undefined),
      refresh: vi.fn(),
    };
    render(
      <EmailVerificationPrompt
        email="person@example.org"
        onVerified={vi.fn()}
        actions={actions}
      />,
    );
    expect(actions.send).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "Send verification email" }),
      );
    });
    expect(actions.send).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("button", { name: "Resend verification email" }),
    ).toBeDisabled();
    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    expect(
      screen.getByRole("button", { name: "Resend verification email" }),
    ).toBeEnabled();
  });

  it("retains the destination until refresh confirms verification", async () => {
    const actions = {
      send: vi.fn(),
      refresh: vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true),
    };
    const onVerified = vi.fn();
    render(
      <EmailVerificationPrompt
        email="person@example.org"
        onVerified={onVerified}
        actions={actions}
      />,
    );
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "I verified my email" }),
      );
    });
    expect(onVerified).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("not verified yet");
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "I verified my email" }),
      );
    });
    expect(onVerified).toHaveBeenCalledTimes(1);
  });

  it("keeps failed sends and refreshes retryable", async () => {
    const actions = {
      send: vi.fn().mockRejectedValue(new Error("offline")),
      refresh: vi.fn().mockRejectedValue(new Error("offline")),
    };
    const onVerified = vi.fn();
    render(
      <EmailVerificationPrompt
        email="person@example.org"
        onVerified={onVerified}
        actions={actions}
      />,
    );
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "Send verification email" }),
      );
    });
    expect(screen.getByText(/Could not send/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Send verification email" }),
    ).toBeEnabled();
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "I verified my email" }),
      );
    });
    expect(screen.getByText(/Could not check/)).toBeInTheDocument();
    expect(onVerified).not.toHaveBeenCalled();
  });
});
