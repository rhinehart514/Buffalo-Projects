import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { StatementModel } from "./recordView";
import { Statement, TextEditor, statementState } from "./Statement";

const NOW = Date.parse("2026-11-18T17:00:00.000Z");

const said: StatementModel = {
  id: "wants",
  text: "Looking for a hockey-ops mentor",
  signer: { verb: "Said by", who: "you", at: "2026-11-03T15:00:00.000Z" },
  reach: "Only you",
};

describe("statementState", () => {
  it("names the five states", () => {
    expect(statementState(said, false)).toBe("draft");
    expect(statementState(said, true)).toBe("editing");
    expect(statementState({ ...said, reach: "Public" }, false)).toBe("public");
    expect(
      statementState(
        {
          ...said,
          signer: { verb: "Reported by", who: "GitHub", at: null },
        },
        false,
      ),
    ).toBe("source");
    expect(statementState({ signer: said.signer }, false)).toBe("visitor");
  });
});

describe("Statement", () => {
  it("shows a visitor plain text with who said it, and nothing to press", () => {
    const { container } = render(
      <Statement
        statement={{
          ...said,
          reach: undefined,
          signer: { ...said.signer, who: "Jordan" },
        }}
        nowMs={NOW}
      />,
    );
    expect(screen.getByText(said.text)).toBeInTheDocument();
    expect(screen.getByText(/Said by/u)).toHaveTextContent(
      "Said by Jordan · Nov 3",
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.querySelector("[data-state]")).toHaveAttribute(
      "data-state",
      "visitor",
    );
  });

  it("gives the owner the visibility as a word they can change", async () => {
    const onReach = vi.fn();
    render(
      <Statement
        statement={said}
        nowMs={NOW}
        about="What you're after"
        onReach={onReach}
      />,
    );
    const word = screen.getByRole("button", { name: /only you can see it/u });
    expect(word).toHaveTextContent("Only you");
    await userEvent.click(word);
    expect(onReach).toHaveBeenCalledOnce();
  });

  it("edits in place, and Esc puts focus back without saving", async () => {
    const onSave = vi.fn(async () => undefined);
    const { container } = render(
      <Statement
        statement={said}
        nowMs={NOW}
        edit={{
          label: "what you're after",
          render: (done) => (
            <TextEditor
              label="What you're after"
              value={said.text}
              maxLength={200}
              onSave={onSave}
              onDone={done}
            />
          ),
        }}
      />,
    );
    const opener = screen.getByRole("button", {
      name: /Edit what you're after/u,
    });
    await userEvent.click(opener);
    expect(container.querySelector("[data-state]")).toHaveAttribute(
      "data-state",
      "editing",
    );
    expect(screen.getByText(/Said by/u)).toHaveTextContent("editing");
    const field = screen.getByLabelText("What you're after");
    expect(field).toHaveFocus();
    await userEvent.type(field, " for the model");
    await userEvent.keyboard("{Escape}");
    expect(onSave).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: /Edit what you're after/u }),
    ).toHaveFocus();
  });

  it("saves on Enter and keeps the editor open with the reason on failure", async () => {
    const onSave = vi
      .fn<(value: string) => Promise<void>>()
      .mockRejectedValueOnce(new Error("That didn’t save. Nothing changed."))
      .mockResolvedValueOnce(undefined);
    render(
      <Statement
        statement={said}
        nowMs={NOW}
        edit={{
          label: "what you're after",
          render: (done) => (
            <TextEditor
              label="What you're after"
              value=""
              maxLength={200}
              onSave={onSave}
              onDone={done}
            />
          ),
        }}
      />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Edit what you're after/u }),
    );
    await userEvent.type(
      screen.getByLabelText("What you're after"),
      "A mentor{Enter}",
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That didn’t save. Nothing changed.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenLastCalledWith("A mentor");
    expect(await screen.findByText(said.text)).toBeInTheDocument();
  });

  it("never offers to edit what a source reported", () => {
    render(
      <Statement
        statement={{
          ...said,
          reach: "Public",
          signer: { verb: "Reported by", who: "GitHub", at: null },
        }}
        nowMs={NOW}
        edit={{ label: "it", render: () => null }}
      />,
    );
    expect(screen.queryByRole("button", { name: /Edit/u })).toBeNull();
  });
});
