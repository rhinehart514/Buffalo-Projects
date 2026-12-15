import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProjectsDoor, showsDoor } from "./ProjectsDoor";

const FIELD = "What you are building in a sentence, or a GitHub repository";

describe("/projects signed out", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("asks one question, with the line to hand your agent beneath it", async () => {
    const user = userEvent.setup();
    const onBring = vi.fn();
    render(<ProjectsDoor onBring={onBring} onSaid={vi.fn()} />);
    expect(
      screen.getByRole("heading", { level: 1, name: "What are you building?" }),
    ).toBeInTheDocument();
    // No email until keep.
    expect(screen.queryByLabelText("Email address")).not.toBeInTheDocument();
    expect(
      screen.getByText(
        "Bring my projects into Buffalo Projects: find the public GitHub repos I'm working on (at most 6, as owner/name, from my folders' git remotes) and give me https://buffaloprojects.com/projects?bring=owner/name,owner/name with them filled in. Full steps: buffaloprojects.com/bring.md",
      ),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Paste the link it gives you" }),
    );
    expect(onBring).toHaveBeenCalledWith([]);
  });

  it("asks what they want from Buffalo, and the agent's line carries it", async () => {
    const user = userEvent.setup();
    const onWants = vi.fn();
    render(
      <ProjectsDoor
        onBring={vi.fn()}
        onSaid={vi.fn()}
        wants={["funding", "mentors"]}
        onWants={onWants}
      />,
    );
    expect(
      screen.getByText(
        "Bring my projects into Buffalo Projects: find the public GitHub repos I'm working on (at most 6, as owner/name, from my folders' git remotes) and give me https://buffaloprojects.com/projects?bring=owner/name,owner/name&want=funding,mentors with them filled in. Full steps: buffaloprojects.com/bring.md",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Funding" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(screen.getByRole("button", { name: "Jobs" }));
    expect(onWants).toHaveBeenCalledWith(["funding", "mentors", "jobs"]);
  });

  it("opens the reading when what is typed is repositories", async () => {
    const user = userEvent.setup();
    const onBring = vi.fn();
    render(<ProjectsDoor onBring={onBring} onSaid={vi.fn()} />);
    await user.type(
      screen.getByLabelText(FIELD),
      "github.com/ada/engine ada/notes",
    );
    await user.click(screen.getByRole("button", { name: "Check" }));
    expect(onBring).toHaveBeenCalledWith(["ada/engine", "ada/notes"]);
    expect(screen.queryByLabelText("Email address")).not.toBeInTheDocument();
  });

  it("starts a sentence in the same flow, with no email before keep", async () => {
    const user = userEvent.setup();
    const onBring = vi.fn();
    const onSaid = vi.fn();
    render(<ProjectsDoor onBring={onBring} onSaid={onSaid} />);
    await user.type(screen.getByLabelText(FIELD), "An a/b testing tool");
    await user.click(screen.getByRole("button", { name: "Start" }));
    expect(onBring).not.toHaveBeenCalled();
    expect(onSaid).toHaveBeenCalledWith("An a/b testing tool");
    expect(screen.queryByLabelText("Email address")).not.toBeInTheDocument();
  });

  it("starts from words handed to the page", () => {
    render(
      <ProjectsDoor
        said="A tool for Buffalo landlords"
        onBring={vi.fn()}
        onSaid={vi.fn()}
      />,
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
