import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProjectsDoor, showsDoor } from "./ProjectsDoor";

describe("/projects signed out", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("asks one question and nothing else", () => {
    render(<ProjectsDoor />);
    expect(
      screen.getByRole("heading", { level: 1, name: "What are you building?" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "One sentence starts a project. It stays private until you share it.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText("A delivery app for Buffalo bakeries…"),
    ).toBeInTheDocument();
    // Nothing to keep until there is a sentence.
    expect(screen.queryByLabelText("Email address")).not.toBeInTheDocument();
  });

  it("keeps the sentence typed through the email door", async () => {
    const user = userEvent.setup();
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        Response.json(
          { status: "sent", email: "ada@example.com" },
          { status: 200 },
        ),
      );
    render(<ProjectsDoor />);
    await user.type(
      screen.getByLabelText("What are you building, in a sentence"),
      "A delivery app for Buffalo bakeries",
    );
    await user.click(screen.getByRole("button", { name: "Start" }));
    // The sentence is the headline now, and its field gives way to the email.
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "A delivery app for Buffalo bakeries",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText("What are you building, in a sentence"),
    ).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    await user.click(screen.getByRole("button", { name: "Keep" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("/api/auth/door");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      email: "ada@example.com",
      returnTo: "/projects",
      intent: {
        kind: "keepProject",
        payload: { said: "A delivery app for Buffalo bakeries" },
      },
    });
  });

  it("starts from words handed to the page", () => {
    render(<ProjectsDoor said="A tool for Buffalo landlords" />);
    expect(
      screen.getByLabelText("What are you building, in a sentence"),
    ).toHaveValue("A tool for Buffalo landlords");
  });
});

describe("which /projects shows", () => {
  it("shows the door to whoever auth says is signed out", () => {
    expect(showsDoor({ initialized: true, uid: null, hinted: true })).toBe(
      true,
    );
    expect(showsDoor({ initialized: true, uid: "u1", hinted: false })).toBe(
      false,
    );
  });

  it("trusts the session hint until auth has read, so an owner never sees the door", () => {
    expect(showsDoor({ initialized: false, uid: null, hinted: true })).toBe(
      false,
    );
    expect(showsDoor({ initialized: false, uid: null, hinted: false })).toBe(
      true,
    );
  });
});
