import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LeaveScreen } from "./LeaveScreen";

const TOKEN = `${"a".repeat(64)}.sig`;

describe("LeaveScreen", () => {
  it("asks a waiting person to confirm with one press, naming the masked address", () => {
    const { container } = render(
      <LeaveScreen
        token={TOKEN}
        view={{ kind: "waiting", email: "m***@example.com" }}
      />,
    );
    expect(
      screen.getByRole("heading", {
        name: "Take m***@example.com off the list?",
      }),
    ).toBeTruthy();
    const form = container.querySelector("form");
    expect(form?.getAttribute("method")).toBe("post");
    expect(form?.getAttribute("action")).toBe(
      `/api/waitlist/leave/${encodeURIComponent(TOKEN)}`,
    );
    expect(
      screen.getByRole("button", { name: "Take me off the list" }),
    ).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says when the last press did not go through", () => {
    render(
      <LeaveScreen
        token={TOKEN}
        view={{ kind: "waiting", email: "m***@example.com" }}
        failed
      />,
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "nothing was changed",
    );
  });

  it("says only that an invalid link does not work, with no address and no button", () => {
    const { container } = render(
      <LeaveScreen token="forged" view={{ kind: "invalid" }} />,
    );
    expect(
      screen.getByRole("heading", { name: "This link doesn’t work." }),
    ).toBeTruthy();
    expect(container.querySelector("form")).toBeNull();
    expect(container.textContent).not.toContain("@");
  });

  it("tells someone already let in that they are in and points to account settings", () => {
    const { container } = render(
      <LeaveScreen
        token={TOKEN}
        view={{ kind: "admitted", email: "m***@example.com" }}
      />,
    );
    expect(
      screen.getByRole("heading", { name: "m***@example.com is already in." }),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Open account settings" })
        .getAttribute("href"),
    ).toBe("/app/settings");
    expect(container.querySelector("form")).toBeNull();
  });

  it("says a person who left is off the list", () => {
    render(
      <LeaveScreen
        token={TOKEN}
        view={{ kind: "gone", email: "m***@example.com" }}
      />,
    );
    expect(
      screen.getByRole("heading", {
        name: "m***@example.com is not on the list.",
      }),
    ).toBeTruthy();
  });
});
