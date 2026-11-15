import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RequestDoorResult } from "./contracts";
import { EmailDoorField, inboxesFor } from "./EmailDoorField";

function answer(status: number, body: RequestDoorResult | { error: string }) {
  return vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(Response.json(body, { status }));
}

describe("EmailDoorField", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("rests as one action in the person's words and opens in place into the field", async () => {
    const user = userEvent.setup();
    render(<EmailDoorField actionLabel="Ask if it's still open" />);
    const open = screen.getAllByRole("button", {
      name: "Ask if it's still open",
    })[0]!;
    await user.click(open);
    expect(screen.getByLabelText("Email address")).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.getByLabelText("Email address")).not.toHaveFocus();
  });

  it("says in plain words when the address is not one", async () => {
    const user = userEvent.setup();
    render(<EmailDoorField startOpen />);
    await user.type(screen.getByLabelText("Email address"), "nope");
    await user.click(screen.getByRole("button", { name: "Send link" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "That doesn't look like an email.",
    );
  });

  it("sends, names the address, remembers it and calls onSent", async () => {
    const user = userEvent.setup();
    const onSent = vi.fn();
    const fetchSpy = answer(200, { status: "sent", email: "jamie@gmail.com" });
    render(
      <EmailDoorField
        startOpen
        returnTo="/jobs/1"
        sentNote="Open it to ask Kaleida Health."
        onSent={onSent}
      />,
    );
    await user.type(screen.getByLabelText("Email address"), "Jamie@Gmail.com");
    await user.click(screen.getByRole("button", { name: "Send link" }));
    await waitFor(() =>
      expect(screen.getByText("jamie@gmail.com")).toBeInTheDocument(),
    );
    expect(onSent).toHaveBeenCalledWith("jamie@gmail.com");
    expect(window.localStorage.getItem("bp.door.email")).toBe(
      "jamie@gmail.com",
    );
    expect(
      screen.getByText("Open it to ask Kaleida Health."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Open Gmail" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Open Outlook" }),
    ).not.toBeInTheDocument();
    expect(JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body))).toMatchObject(
      {
        email: "jamie@gmail.com",
        returnTo: "/jobs/1",
      },
    );
    // Resend waits 30 seconds, shown as a mono clock.
    expect(screen.getByRole("button", { name: /Resend/ })).toBeDisabled();
    expect(screen.getByText("0:30")).toBeInTheDocument();
  });

  it("returns to the field with the fix when sending fails", async () => {
    const user = userEvent.setup();
    answer(502, { error: "x" });
    render(<EmailDoorField startOpen />);
    await user.type(screen.getByLabelText("Email address"), "a@b.co");
    await user.click(screen.getByRole("button", { name: "Send link" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That didn't send",
    );
    expect(screen.getByLabelText("Email address")).toHaveValue("a@b.co");
  });

  it("lets the person use another email", async () => {
    const user = userEvent.setup();
    answer(200, { status: "sent", email: "a@b.co" });
    render(<EmailDoorField startOpen defaultEmail="a@b.co" />);
    await user.click(screen.getByRole("button", { name: "Send link" }));
    await user.click(
      await screen.findByRole("button", { name: "Use another email" }),
    );
    expect(screen.getByLabelText("Email address")).toHaveValue("");
  });

  it("offers the matching inbox, or both when it cannot tell", () => {
    expect(inboxesFor("a@gmail.com")).toEqual(["gmail"]);
    expect(inboxesFor("a@outlook.com")).toEqual(["outlook"]);
    expect(inboxesFor("a@buffalo.edu")).toEqual(["gmail", "outlook"]);
  });
});
