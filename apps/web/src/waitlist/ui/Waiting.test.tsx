import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { WaitingBand, waitingLead } from "./WaitingBand";
import { openWhileWaiting, ordinal } from "./WaitingContext";
import { closedPart } from "./WaitingScreen";
import { WaitingStart } from "./WaitingStart";

import { SayContext } from "@/profile/parts";

/** The sheet mounts inside the screen, which carries data-instrument. */
function onScreen(children: React.ReactNode, say = vi.fn()) {
  return render(
    <SayContext.Provider value={say}>
      <div data-instrument="">{children}</div>
    </SayContext.Provider>,
  );
}

describe("what a waiting person may open", () => {
  it("opens the board and bringing work in from GitHub, nothing else under /app", () => {
    expect(openWhileWaiting("/app")).toBe(true);
    expect(openWhileWaiting("/app/")).toBe(true);
    expect(openWhileWaiting("/app/import")).toBe(true);
    for (const closed of [
      "/app/team",
      "/app/team/join/abc",
      "/app/project/mara/shop",
      "/app/connect/moog",
      "/app/people",
      "/app/calls",
      "/app/importer",
    ]) {
      expect(openWhileWaiting(closed)).toBe(false);
    }
  });

  it("names what each closed part is and says it opens when they're let in", () => {
    expect(closedPart("/app/team").title).toBe(
      "Team opens when you’re let in.",
    );
    expect(closedPart("/app/team/join/abc").title).toBe(
      "Team opens when you’re let in.",
    );
    expect(closedPart("/app/project/mara/shop").title).toBe(
      "This project’s page opens when you’re let in.",
    );
    expect(closedPart("/app/connect/moog").title).toBe(
      "Speaking for an organization opens when you’re let in.",
    );
    expect(closedPart("/app/calls").title).toBe(
      "This part opens when you’re let in.",
    );
  });
});

describe("the waiting band", () => {
  it("says a place as people say it", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 112].map(ordinal)).toEqual([
      "1st",
      "2nd",
      "3rd",
      "4th",
      "11th",
      "12th",
      "13th",
      "21st",
      "22nd",
      "101st",
      "112th",
    ]);
    expect(waitingLead(1)).toBe(
      "You’re on the waitlist, and you’re next in line.",
    );
    expect(waitingLead(12)).toBe("You’re on the waitlist, 12th in line.");
    expect(waitingLead(null)).toBe("You’re on the waitlist.");
  });

  it("shows the place only to its person, and both ways to /beta", () => {
    render(<WaitingBand place={12} />);
    expect(
      screen.getByText("You’re on the waitlist, 12th in line."),
    ).toBeVisible();
    expect(screen.getByText(/Only you can see your place\./u)).toBeVisible();
    expect(screen.getByText(/We let people in by hand/u)).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Change your answer" }),
    ).toHaveAttribute("href", "/beta");
    expect(
      screen.getByRole("link", { name: "Leave the list" }),
    ).toHaveAttribute("href", "/beta");
  });

  it("says nothing about a place it couldn't read", () => {
    render(<WaitingBand place={null} />);
    expect(screen.getByText("You’re on the waitlist.")).toBeVisible();
    expect(screen.queryByText(/in line/u)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Only you can see your place/u),
    ).not.toBeInTheDocument();
  });
});

describe("Start here", () => {
  it("starts a first project by its name and one sentence, and keeps it on the board", async () => {
    const user = userEvent.setup();
    const say = vi.fn();
    const addNamed = vi
      .fn()
      .mockResolvedValue({ id: "named/west-side", name: "West Side Prints" });
    onScreen(<WaitingStart actions={{ addNamed }} />, say);

    expect(
      screen.getByRole("heading", {
        name: "Haven’t built anything yet? Start here.",
      }),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Start your first project" }),
    );
    const name = await screen.findByRole("textbox", {
      name: "What you call it",
    });
    await waitFor(() => expect(name).toHaveFocus());
    await user.type(name, "West Side Prints");
    await user.type(
      screen.getByRole("textbox", { name: "One line about it" }),
      "Shirts for local teams",
    );
    await user.click(screen.getByRole("button", { name: "Add it" }));

    expect(addNamed).toHaveBeenCalledWith({
      name: "West Side Prints",
      line: "Shirts for local teams",
    });
    expect(say).toHaveBeenCalledWith({
      text: "West Side Prints is on your board. Only you can see it.",
    });
    await waitFor(() =>
      expect(
        screen.queryByRole("textbox", { name: "What you call it" }),
      ).not.toBeInTheDocument(),
    );
  });

  it("asks for a name before adding anything", async () => {
    const user = userEvent.setup();
    const addNamed = vi.fn();
    onScreen(<WaitingStart actions={{ addNamed }} />);
    await user.click(
      screen.getByRole("button", { name: "Start your first project" }),
    );
    await user.click(await screen.findByRole("button", { name: "Add it" }));
    expect(await screen.findByText("Say what you call it.")).toBeVisible();
    expect(addNamed).not.toHaveBeenCalled();
  });

  it("keeps the sheet open and says why when adding fails", async () => {
    const user = userEvent.setup();
    const addNamed = vi.fn().mockRejectedValue(new Error("down"));
    onScreen(<WaitingStart actions={{ addNamed }} />);
    await user.click(
      screen.getByRole("button", { name: "Start your first project" }),
    );
    await user.type(
      await screen.findByRole("textbox", { name: "What you call it" }),
      "Night market",
    );
    await user.click(screen.getByRole("button", { name: "Add it" }));
    expect(
      await screen.findByText("Couldn’t add it. Try again."),
    ).toBeVisible();
    expect(
      screen.getByRole("textbox", { name: "What you call it" }),
    ).toBeInTheDocument();
  });
});
