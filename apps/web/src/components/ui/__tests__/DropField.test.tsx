import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DropField } from "../DropField";

describe("DropField", () => {
  it("requires content before submitting and treats Enter as submit but Shift+Enter as newline", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const onValueChange = vi.fn();
    const { rerender } = render(
      <DropField value="" onValueChange={onValueChange} onSubmit={onSubmit} />,
    );

    const textarea = screen.getByRole("textbox", { name: "What you shipped" });
    expect(screen.getByRole("button", { name: "Add" })).toBeDisabled();
    fireEvent.keyDown(textarea, { key: "Enter", code: "Enter" });
    expect(onSubmit).not.toHaveBeenCalled();

    rerender(
      <DropField
        value="A shipped change"
        onValueChange={onValueChange}
        onSubmit={onSubmit}
      />,
    );
    expect(
      screen.getByText("Description detected", { exact: true }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add" })).toBeEnabled();

    fireEvent.keyDown(
      screen.getByRole("textbox", { name: "What you shipped" }),
      {
        key: "Enter",
        code: "Enter",
        shiftKey: true,
      },
    );
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.keyDown(
      screen.getByRole("textbox", { name: "What you shipped" }),
      {
        key: "Enter",
        code: "Enter",
      },
    );
    expect(onSubmit).toHaveBeenCalledOnce();

    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it("identifies a GitHub source and sends selected files and folders to the owner", () => {
    const onFiles = vi.fn();
    const onSubmit = vi.fn();
    const file = new File(["readme"], "README.md", { type: "text/markdown" });
    const folderFile = new File(["source"], "src/index.ts", {
      type: "text/typescript",
    });
    const { container } = render(
      <DropField
        value="https://github.com/buffalo-projects/web"
        onValueChange={vi.fn()}
        onSubmit={onSubmit}
        onFiles={onFiles}
        allowFolders
      />,
    );

    expect(screen.getByText(/GitHub detected/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Upload files" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Upload folder" }),
    ).toBeInTheDocument();

    const inputs = container.querySelectorAll('input[type="file"]');
    expect(inputs).toHaveLength(2);
    fireEvent.change(inputs[0], { target: { files: [file] } });
    fireEvent.change(inputs[1], { target: { files: [folderFile] } });
    expect(onFiles).toHaveBeenNthCalledWith(1, [file]);
    expect(onFiles).toHaveBeenNthCalledWith(2, [folderFile]);
  });

  it("shows a drag target while files are over the field and reports dropped files", () => {
    const onFiles = vi.fn();
    const file = new File(["content"], "notes.txt", { type: "text/plain" });
    render(
      <DropField
        value="notes"
        onValueChange={vi.fn()}
        onSubmit={vi.fn()}
        onFiles={onFiles}
      />,
    );

    const textarea = screen.getByRole("textbox", { name: "What you shipped" });
    const field = textarea.parentElement;
    expect(field).not.toBeNull();
    fireEvent.dragOver(field!, { dataTransfer: { files: [] } });
    expect(screen.getByText("Drop to add to your record")).toBeVisible();

    fireEvent.drop(field!, { dataTransfer: { files: [file] } });
    expect(onFiles).toHaveBeenCalledWith([file]);
    expect(
      screen.queryByText("Drop to add to your record"),
    ).not.toBeInTheDocument();
  });

  it("exposes invalid and loading states without allowing submission when disabled", () => {
    render(
      <DropField
        value="A link"
        onValueChange={vi.fn()}
        onSubmit={vi.fn()}
        error="That source could not be read."
        isLoading
        disabled
      />,
    );

    expect(
      screen.getByRole("textbox", { name: "What you shipped" }),
    ).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "That source could not be read.",
    );
    expect(screen.getByRole("button", { name: "Adding…" })).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: "Upload files" }),
    ).not.toBeInTheDocument();
  });
});
