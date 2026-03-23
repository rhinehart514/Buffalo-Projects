import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MilestoneForm } from "../MilestoneForm";

// Mock sonner toast
vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

import { toast } from "sonner";

describe("MilestoneForm", () => {
  const onSubmit = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  // ─── Basic Rendering ─────────────────────────────────────────────

  it("renders 3 textareas for shipped, learned, and next", () => {
    render(<MilestoneForm week={1} track="builder" onSubmit={onSubmit} />);

    expect(
      screen.getByLabelText(/What did you ship this week/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/What did you learn/)).toBeInTheDocument();
    expect(screen.getByLabelText(/What's next/)).toBeInTheDocument();
  });

  it("renders week and prompt info", () => {
    render(<MilestoneForm week={1} track="builder" onSubmit={onSubmit} />);

    // Multiple elements contain "Week 1" text
    expect(screen.getAllByText(/Week 1/).length).toBeGreaterThan(0);
    expect(
      screen.getByText(/Orientation \+ Problem Selection/),
    ).toBeInTheDocument();
  });

  // ─── Evidence Link Addition/Removal ──────────────────────────────

  it("adds a valid evidence link", () => {
    render(<MilestoneForm week={1} track="builder" onSubmit={onSubmit} />);

    const input = screen.getByPlaceholderText("https://...");
    fireEvent.change(input, { target: { value: "https://example.com" } });
    fireEvent.click(screen.getByText("Add"));

    expect(screen.getByText("example.com")).toBeInTheDocument();
  });

  it("removes an evidence link when x is clicked", () => {
    render(<MilestoneForm week={1} track="builder" onSubmit={onSubmit} />);

    const input = screen.getByPlaceholderText("https://...");
    fireEvent.change(input, { target: { value: "https://example.com" } });
    fireEvent.click(screen.getByText("Add"));

    expect(screen.getByText("example.com")).toBeInTheDocument();

    // Click the remove button (x character)
    fireEvent.click(screen.getByText("×"));
    expect(screen.queryByText("example.com")).not.toBeInTheDocument();
  });

  it("adds link on Enter key press", () => {
    render(<MilestoneForm week={1} track="builder" onSubmit={onSubmit} />);

    const input = screen.getByPlaceholderText("https://...");
    fireEvent.change(input, { target: { value: "https://test.org" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(screen.getByText("test.org")).toBeInTheDocument();
  });

  // ─── URL Validation ─────────────────────────────────────────────

  it("rejects invalid URLs with toast error", () => {
    render(<MilestoneForm week={1} track="builder" onSubmit={onSubmit} />);

    const input = screen.getByPlaceholderText("https://...");
    fireEvent.change(input, { target: { value: "not-a-url" } });
    fireEvent.click(screen.getByText("Add"));

    expect(toast.error).toHaveBeenCalledWith(
      "Please enter a valid URL (e.g. https://example.com)",
    );
  });

  it("rejects non-http/https protocols", () => {
    render(<MilestoneForm week={1} track="builder" onSubmit={onSubmit} />);

    const input = screen.getByPlaceholderText("https://...");
    fireEvent.change(input, { target: { value: "ftp://files.example.com" } });
    fireEvent.click(screen.getByText("Add"));

    expect(toast.error).toHaveBeenCalledWith(
      "Only http and https links are supported.",
    );
  });

  it("prevents duplicate links when normalized URL matches", () => {
    render(<MilestoneForm week={1} track="builder" onSubmit={onSubmit} />);

    const input = screen.getByPlaceholderText("https://...");

    // Add first link (URL normalizes to include trailing slash)
    fireEvent.change(input, {
      target: { value: "https://example.com/" },
    });
    fireEvent.click(screen.getByText("Add"));

    // Try to add the exact same normalized URL
    fireEvent.change(input, {
      target: { value: "https://example.com/" },
    });
    fireEvent.click(screen.getByText("Add"));

    // Should only have one chip
    const links = screen.getAllByText("example.com");
    expect(links).toHaveLength(1);
  });

  // ─── Character Counter ──────────────────────────────────────────

  it("displays character counter for each field", () => {
    render(<MilestoneForm week={1} track="builder" onSubmit={onSubmit} />);

    // All fields start at 0 / 5000
    const counters = screen.getAllByText("0 / 5000");
    expect(counters.length).toBe(3);
  });

  it("updates character counter when typing", () => {
    render(<MilestoneForm week={1} track="builder" onSubmit={onSubmit} />);

    const shippedInput = screen.getByLabelText(/What did you ship this week/);
    fireEvent.change(shippedInput, { target: { value: "Hello" } });

    expect(screen.getByText("5 / 5000")).toBeInTheDocument();
  });

  // ─── Submit Button Disabled When Empty ──────────────────────────

  it("disables submit button when fields are empty", () => {
    render(<MilestoneForm week={1} track="builder" onSubmit={onSubmit} />);

    const submitButton = screen.getByRole("button", {
      name: /Submit Week 1 Milestone/,
    });
    expect(submitButton).toBeDisabled();
  });

  it("enables submit button when all required fields are filled", () => {
    render(<MilestoneForm week={1} track="builder" onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText(/What did you ship this week/), {
      target: { value: "Built something" },
    });
    fireEvent.change(screen.getByLabelText(/What did you learn/), {
      target: { value: "Learned something" },
    });
    fireEvent.change(screen.getByLabelText(/What's next/), {
      target: { value: "Plan something" },
    });

    const submitButton = screen.getByRole("button", {
      name: /Submit Week 1 Milestone/,
    });
    expect(submitButton).not.toBeDisabled();
  });

  // ─── Double-Confirmation ────────────────────────────────────────

  it("requires double-click confirmation to submit", async () => {
    render(<MilestoneForm week={1} track="builder" onSubmit={onSubmit} />);

    // Fill all fields
    fireEvent.change(screen.getByLabelText(/What did you ship this week/), {
      target: { value: "Built something" },
    });
    fireEvent.change(screen.getByLabelText(/What did you learn/), {
      target: { value: "Learned something" },
    });
    fireEvent.change(screen.getByLabelText(/What's next/), {
      target: { value: "Plan something" },
    });

    // First click enters confirmation mode
    fireEvent.click(
      screen.getByRole("button", { name: /Submit Week 1 Milestone/ }),
    );

    expect(
      screen.getByText(/This will advance you to Week 2/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Confirm & Submit/ }),
    ).toBeInTheDocument();

    // Shows a Cancel button
    expect(screen.getByText("Cancel")).toBeInTheDocument();

    // Second click actually submits
    fireEvent.click(screen.getByRole("button", { name: /Confirm & Submit/ }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        shipped: "Built something",
        learned: "Learned something",
        next: "Plan something",
        evidenceLinks: [],
      });
    });
  });

  it("shows 'program completion' text on week 5 confirmation", () => {
    render(<MilestoneForm week={5} track="builder" onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText(/What did you ship this week/), {
      target: { value: "Final demo" },
    });
    fireEvent.change(screen.getByLabelText(/What did you learn/), {
      target: { value: "Everything" },
    });
    fireEvent.change(screen.getByLabelText(/What's next/), {
      target: { value: "Graduate" },
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Submit Week 5 Milestone/ }),
    );

    expect(screen.getByText(/program completion/)).toBeInTheDocument();
  });

  // ─── Edit Mode ──────────────────────────────────────────────────

  it("pre-fills form in edit mode", () => {
    render(
      <MilestoneForm
        week={1}
        track="builder"
        onSubmit={onSubmit}
        initialValues={{
          shipped: "Original shipped",
          learned: "Original learned",
          next: "Original next",
          evidenceLinks: ["https://example.com"],
        }}
        submitLabel="Update milestone"
      />,
    );

    expect(screen.getByDisplayValue("Original shipped")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Original learned")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Original next")).toBeInTheDocument();
    expect(screen.getByText("example.com")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Update milestone/ }),
    ).toBeInTheDocument();
  });

  it("shows cancel button in edit mode", () => {
    const onCancelEdit = vi.fn();
    render(
      <MilestoneForm
        week={1}
        track="builder"
        onSubmit={onSubmit}
        initialValues={{
          shipped: "test",
          learned: "test",
          next: "test",
          evidenceLinks: [],
        }}
        onCancelEdit={onCancelEdit}
      />,
    );

    fireEvent.click(screen.getByText("Cancel"));
    expect(onCancelEdit).toHaveBeenCalled();
  });

  it("shows edit-specific confirmation text", () => {
    render(
      <MilestoneForm
        week={1}
        track="builder"
        onSubmit={onSubmit}
        initialValues={{
          shipped: "test",
          learned: "test",
          next: "test",
          evidenceLinks: [],
        }}
      />,
    );

    // Enter confirmation mode
    fireEvent.click(
      screen.getByRole("button", { name: /Update Week 1 Milestone/ }),
    );

    expect(
      screen.getByText("Click again to confirm your changes."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Confirm & Update/ }),
    ).toBeInTheDocument();
  });

  // ─── Keyboard Shortcut Hint ─────────────────────────────────────

  it("shows Ctrl+Enter hint when form is valid and not confirming", () => {
    render(<MilestoneForm week={1} track="builder" onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText(/What did you ship this week/), {
      target: { value: "test" },
    });
    fireEvent.change(screen.getByLabelText(/What did you learn/), {
      target: { value: "test" },
    });
    fireEvent.change(screen.getByLabelText(/What's next/), {
      target: { value: "test" },
    });

    expect(screen.getByText(/\+Enter to submit/)).toBeInTheDocument();
  });

  // ─── Evidence Links Label ───────────────────────────────────────

  it("shows evidence links as optional with max count", () => {
    render(<MilestoneForm week={1} track="builder" onSubmit={onSubmit} />);

    expect(
      screen.getByText(/Evidence links \(optional, max 10\)/),
    ).toBeInTheDocument();
  });
});
