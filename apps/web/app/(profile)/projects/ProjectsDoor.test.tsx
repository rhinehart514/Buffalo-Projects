import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProjectsDoor, showsDoor } from "./ProjectsDoor";

const FIELD = "A GitHub repository, or what you are building in a sentence";

describe("/projects signed out", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("leads with bringing projects in, then the field and three facts", async () => {
    const user = userEvent.setup();
    const onBring = vi.fn();
    render(<ProjectsDoor onBring={onBring} />);
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Bring what you’re building",
      }),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Bring your projects" }),
    );
    expect(onBring).toHaveBeenCalledWith([]);
    expect(screen.getByLabelText(FIELD)).toBeInTheDocument();
    const facts = screen.getByRole("list", { name: "What a project holds" });
    expect(facts.querySelectorAll("li")).toHaveLength(3);
    expect(facts).toHaveTextContent("Read, not typed");
    expect(facts).toHaveTextContent("Around you");
    expect(facts).toHaveTextContent("Yours");
    // Nothing to keep until there is a sentence.
    expect(screen.queryByLabelText("Email address")).not.toBeInTheDocument();
  });

  it("opens the reading when what is typed is repositories", async () => {
    const user = userEvent.setup();
    const onBring = vi.fn();
    render(<ProjectsDoor onBring={onBring} />);
    await user.type(
      screen.getByLabelText(FIELD),
      "github.com/ada/engine ada/notes",
    );
    await user.click(screen.getByRole("button", { name: "Read" }));
    expect(onBring).toHaveBeenCalledWith(["ada/engine", "ada/notes"]);
    expect(screen.queryByLabelText("Email address")).not.toBeInTheDocument();
  });

  it("keeps a sentence that only mentions a slash as an idea", async () => {
    const user = userEvent.setup();
    const onBring = vi.fn();
    render(<ProjectsDoor onBring={onBring} />);
    await user.type(screen.getByLabelText(FIELD), "An a/b testing tool");
    await user.click(screen.getByRole("button", { name: "Start" }));
    expect(onBring).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Email address")).toBeInTheDocument();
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
    render(<ProjectsDoor onBring={vi.fn()} />);
    await user.type(
      screen.getByLabelText(FIELD),
      "A delivery app for Buffalo bakeries",
    );
    await user.click(screen.getByRole("button", { name: "Start" }));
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
    render(
      <ProjectsDoor said="A tool for Buffalo landlords" onBring={vi.fn()} />,
    );
    expect(screen.getByLabelText(FIELD)).toHaveValue(
      "A tool for Buffalo landlords",
    );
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
