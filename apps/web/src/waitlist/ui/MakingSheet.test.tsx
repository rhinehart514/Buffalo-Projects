import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { MyWaitlistView } from "../contracts";

import { MakingAnswer, hasAnswered, shownLink } from "./MakingAnswer";
import { MakingSheet, problemFrom } from "./MakingSheet";

function entry(overrides: Partial<MyWaitlistView> = {}): MyWaitlistView {
  return {
    status: "waiting",
    place: 3,
    joinedAt: "2026-11-17T12:00:00.000Z",
    makingLink: null,
    makingSentence: null,
    startingFresh: false,
    organization: null,
    hasProject: false,
    admittedAt: null,
    ...overrides,
  };
}

/** The sheet mounts inside the screen, which carries data-instrument. */
function onScreen(children: React.ReactNode) {
  return render(<div data-instrument="">{children}</div>);
}

describe("hasAnswered and shownLink", () => {
  it("counts any part of the answer", () => {
    expect(hasAnswered(entry())).toBe(false);
    expect(hasAnswered(entry({ makingLink: "https://a.co" }))).toBe(true);
    expect(hasAnswered(entry({ makingSentence: "A film" }))).toBe(true);
    expect(hasAnswered(entry({ startingFresh: true }))).toBe(true);
    expect(hasAnswered(entry({ organization: "Moog" }))).toBe(true);
  });

  it("reads a link without its scheme or trailing slash", () => {
    expect(shownLink("https://github.com/ada/oven/")).toBe(
      "github.com/ada/oven",
    );
    expect(shownLink("http://example.com")).toBe("example.com");
  });

  it("falls back to plain words when an error has none", () => {
    expect(problemFrom(new Error("That link is too long."))).toBe(
      "That link is too long.",
    );
    expect(problemFrom(null)).toBe("Couldn’t save that. Try again.");
  });
});

describe("MakingSheet", () => {
  it("saves a link and a sentence, and the organization once it is ticked", async () => {
    const user = userEvent.setup();
    const saved = entry({ makingLink: "https://oven.example" });
    const save = vi.fn().mockResolvedValue(saved);
    const onSaved = vi.fn();
    onScreen(
      <MakingSheet
        entry={entry()}
        save={save}
        onSaved={onSaved}
        onClose={vi.fn()}
      />,
    );
    const dialog = await screen.findByRole("dialog", {
      name: "What are you making?",
    });
    expect(
      within(dialog).queryByLabelText("The organization’s name"),
    ).toBeNull();

    await user.type(
      within(dialog).getByLabelText("A link to it"),
      "oven.example",
    );
    await user.type(
      within(dialog).getByLabelText("Or say it in a sentence"),
      "A bakery  that   delivers by bike.",
    );
    await user.click(
      within(dialog).getByRole("checkbox", {
        name: "I’m with an organization",
      }),
    );
    await user.type(
      within(dialog).getByLabelText("The organization’s name"),
      "Five Points Bakery",
    );
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(save).toHaveBeenCalledWith({
      link: "oven.example",
      sentence: "A bakery  that   delivers by bike.",
      startingFresh: false,
      organization: "Five Points Bakery",
    });
    expect(onSaved).toHaveBeenCalledWith(saved);
  });

  it("starts from the answer they gave, so it can be changed", async () => {
    onScreen(
      <MakingSheet
        entry={entry({
          makingLink: "https://oven.example",
          makingSentence: "A bakery.",
          organization: "Five Points Bakery",
        })}
        save={vi.fn()}
        onSaved={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("A link to it")).toHaveValue(
      "https://oven.example",
    );
    expect(
      within(dialog).getByLabelText("Or say it in a sentence"),
    ).toHaveValue("A bakery.");
    expect(
      within(dialog).getByLabelText("The organization’s name"),
    ).toHaveValue("Five Points Bakery");
  });

  it("unticking the organization clears it", async () => {
    const user = userEvent.setup();
    const save = vi.fn().mockResolvedValue(entry());
    onScreen(
      <MakingSheet
        entry={entry({
          makingSentence: "A film.",
          organization: "Squeaky Wheel",
        })}
        save={save}
        onSaved={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("checkbox", {
        name: "I’m with an organization",
      }),
    );
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ sentence: "A film.", organization: null }),
    );
  });

  it("keeps 'Nothing yet' when only the organization changes", async () => {
    const user = userEvent.setup();
    const save = vi.fn().mockResolvedValue(entry());
    onScreen(
      <MakingSheet
        entry={entry({ startingFresh: true })}
        save={save}
        onSaved={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("checkbox", {
        name: "I’m with an organization",
      }),
    );
    await user.type(
      within(dialog).getByLabelText("The organization’s name"),
      "Moog",
    );
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(save).toHaveBeenCalledWith({
      link: null,
      sentence: null,
      startingFresh: true,
      organization: "Moog",
    });
  });

  it("shows the API's message and stays open when it refuses", async () => {
    const user = userEvent.setup();
    const save = vi
      .fn()
      .mockRejectedValue(
        new Error(
          "That link doesn't look like a web address. Check it and try again.",
        ),
      );
    const onSaved = vi.fn();
    onScreen(
      <MakingSheet
        entry={entry()}
        save={save}
        onSaved={onSaved}
        onClose={vi.fn()}
      />,
    );
    const dialog = await screen.findByRole("dialog");
    await user.type(
      within(dialog).getByLabelText("A link to it"),
      "not a link",
    );
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "That link doesn't look like a web address. Check it and try again.",
    );
    expect(onSaved).not.toHaveBeenCalled();
    expect(within(dialog).getByRole("button", { name: "Save" })).toBeEnabled();

    // Typing again clears the message.
    await user.type(within(dialog).getByLabelText("A link to it"), "x");
    expect(within(dialog).queryByRole("alert")).toBeNull();
  });

  it("shows a length message from the API", async () => {
    const user = userEvent.setup();
    const save = vi
      .fn()
      .mockRejectedValue(new Error("Keep it to 280 characters."));
    onScreen(
      <MakingSheet
        entry={entry()}
        save={save}
        onSaved={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const dialog = await screen.findByRole("dialog");
    await user.type(
      within(dialog).getByLabelText("Or say it in a sentence"),
      "A long story.",
    );
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Keep it to 280 characters.",
    );
  });
});

describe("MakingAnswer", () => {
  it("one press on the page says they haven't started", async () => {
    const user = userEvent.setup();
    const saved = entry({ startingFresh: true });
    const save = vi.fn().mockResolvedValue(saved);
    const onSaved = vi.fn();
    onScreen(<MakingAnswer entry={entry()} save={save} onSaved={onSaved} />);
    await user.click(
      screen.getByRole("button", { name: "Nothing yet. I want to start." }),
    );
    expect(save).toHaveBeenCalledWith({
      link: null,
      sentence: null,
      startingFresh: true,
      organization: null,
    });
    expect(onSaved).toHaveBeenCalledWith(saved);
  });

  it("says what went wrong when the one press fails", async () => {
    const user = userEvent.setup();
    const save = vi
      .fn()
      .mockRejectedValue(
        new Error("Something went wrong on our side. Try again."),
      );
    onScreen(<MakingAnswer entry={entry()} save={save} onSaved={vi.fn()} />);
    await user.click(
      screen.getByRole("button", { name: "Nothing yet. I want to start." }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong on our side. Try again.",
    );
  });

  it("opens the sheet to tell them more", async () => {
    const user = userEvent.setup();
    onScreen(<MakingAnswer entry={entry()} save={vi.fn()} onSaved={vi.fn()} />);
    await user.click(
      screen.getByRole("button", { name: "Tell us what you’re making" }),
    );
    expect(
      await screen.findByRole("dialog", { name: "What are you making?" }),
    ).toBeVisible();
  });
});
