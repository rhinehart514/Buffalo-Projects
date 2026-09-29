import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { AlertEmailVerification } from "./AlertEmailVerification";

it("says why alerts are held and sends the verification email once", async () => {
  const send = vi.fn(async () => undefined);
  render(<AlertEmailVerification email="new@example.com" send={send} />);
  expect(
    screen.getByText(
      "Alert emails only go to a verified address. Verify new@example.com to receive them.",
    ),
  ).toBeVisible();
  await userEvent.click(
    screen.getByRole("button", { name: "Send verification email" }),
  );
  expect(send).toHaveBeenCalledTimes(1);
  expect(
    screen.getByRole("button", { name: "Verification email sent" }),
  ).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent(
    "Open the link in that email.",
  );
});

it("lets people retry when the email cannot be sent", async () => {
  const send = vi.fn(async () => {
    throw new Error("auth/too-many-requests");
  });
  render(<AlertEmailVerification email={null} send={send} />);
  await userEvent.click(
    screen.getByRole("button", { name: "Send verification email" }),
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "Could not send the verification email.",
  );
  expect(
    screen.getByRole("button", { name: "Send verification email" }),
  ).toBeEnabled();
});
