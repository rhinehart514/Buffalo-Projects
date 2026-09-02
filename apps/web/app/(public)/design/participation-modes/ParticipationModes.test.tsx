import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ParticipationModes } from "./ParticipationModes";

describe("ParticipationModes", () => {
  it("uses participation as the entrance instead of exposing internal layers", () => {
    render(<ParticipationModes />);

    expect(
      screen.getByRole("heading", {
        name: "What are you trying to do in Buffalo?",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Make something/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Find something/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Join something/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /For organizationsConnect what you offer/,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Intelligence")).not.toBeInTheDocument();
    expect(screen.queryByText("Agents")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Act" }),
    ).not.toBeInTheDocument();
  });

  it("takes Make from owner context to a mixed, actionable result", async () => {
    const user = userEvent.setup();
    render(<ParticipationModes />);

    await user.click(screen.getByRole("button", { name: /Make something/ }));
    expect(
      (
        screen.getByRole("textbox", {
          name: "What are you trying to move forward?",
        }) as HTMLTextAreaElement
      ).value,
    ).toContain("neighborhood alerting product");
    expect(
      screen.getByText(/Not saved by Buffalo Projects unless you choose/),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Prepare an example result/ }),
    );

    expect(
      screen.getByText("Finding what can move this forward."),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("The three moves", {}, { timeout: 2500 }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Potential users").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Data").length).toBeGreaterThan(0);
    expect(screen.getAllByText("People and Projects").length).toBeGreaterThan(
      0,
    );
    expect(screen.getByText("What you’re making")).toBeInTheDocument();
    expect(screen.queryByText("Your Project")).not.toBeInTheDocument();

    const dataPath = screen.getByRole("button", {
      name: /Inspect Buffalo’s official open-data catalog/,
    });
    await user.click(dataPath);
    expect(
      screen.getByRole("complementary", { name: "Selected path details" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText("What remains uncertain").length,
    ).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: /Add to next steps/ }));
    expect(
      screen.getByRole("heading", { name: "Your next steps" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Included in Markdown and JSON exports"),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("button", { name: "Your work" }),
    ).not.toBeInTheDocument();
    const continuationTrigger = screen.getByRole("button", {
      name: "Keep this moving",
    });
    await user.click(continuationTrigger);
    expect(
      screen.getByRole("dialog", {
        name: "How should this continue?",
      }),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", {
        name: /Keep this Project active for seven days/,
      }),
    );
    expect(screen.getByText("Your active work")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Open the current brief/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("Move this now")).toBeInTheDocument();
    expect(screen.getByText("Where is this now?")).toBeInTheDocument();
    const stuck = screen.getByRole("button", { name: /I’m stuck/ });
    await user.click(stuck);
    expect(stuck).toHaveAttribute("aria-pressed", "true");

    await user.click(
      screen.getByRole("button", { name: "Start something else" }),
    );
    expect(
      screen.getByRole("button", { name: /Continue what you started/ }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Find something/ }));
    await user.click(
      screen.getByRole("button", { name: /Prepare an example result/ }),
    );
    expect(
      await screen.findByText(
        "Not saved by Buffalo Projects",
        {},
        { timeout: 2500 },
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Your work" }),
    ).toBeInTheDocument();
  });

  it("offers organizations a progressive integration path", async () => {
    const user = userEvent.setup();
    render(<ParticipationModes />);

    await user.click(
      screen.getByRole("button", {
        name: /For organizationsConnect what you offer/,
      }),
    );

    const organizationInput = screen.getByRole("textbox", {
      name: "What does your organization offer or need?",
    });
    expect(organizationInput).toBeInTheDocument();
    expect(
      screen.getByText(/Anyone can suggest a public source/),
    ).toBeInTheDocument();
    expect(screen.getByText("Public page")).toBeInTheDocument();
    expect(screen.getByText("Feed or calendar")).toBeInTheDocument();
    expect(screen.getByText("API or agent")).toBeInTheDocument();

    const organizationForm = organizationInput.closest("form");
    expect(organizationForm).not.toBeNull();
    await user.click(
      within(organizationForm!).getByRole("button", {
        name: "Use the example",
      }),
    );
    await user.click(
      within(organizationForm!).getByRole("button", {
        name: /Prepare an example result/,
      }),
    );
    expect(
      await screen.findByText(
        "No organization change submitted",
        {},
        { timeout: 2500 },
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Suggest a public source")).toBeInTheDocument();
    expect(
      screen.getByText("Control organization information"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Continue this work" }),
    ).not.toBeInTheDocument();
  });

  it("uses a contained mobile inspector and restores focus to its path", async () => {
    const user = userEvent.setup();
    vi.mocked(window.matchMedia).mockImplementation((query: string) => ({
      matches: query === "(max-width: 1120px)",
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    render(<ParticipationModes />);

    await user.click(screen.getByRole("button", { name: /Make something/ }));
    await user.click(
      screen.getByRole("button", { name: /Prepare an example result/ }),
    );
    await screen.findByText("The three moves", {}, { timeout: 2500 });

    const dataPath = screen.getByRole("button", {
      name: /Inspect Buffalo’s official open-data catalog/,
    });
    await user.click(dataPath);
    const dialog = screen.getByRole("dialog", {
      name: "Selected path details",
    });
    expect(dialog).toBeInTheDocument();
    expect(
      within(dialog).getByText(/The product depends on feeds/),
    ).toBeVisible();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Close path details" }),
      ).toHaveFocus(),
    );

    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("dialog", { name: "Selected path details" }),
    ).not.toBeInTheDocument();
    expect(dataPath).toHaveFocus();
  });

  it("returns focus after dismissing continuation choices", async () => {
    const user = userEvent.setup();
    render(<ParticipationModes />);

    await user.click(screen.getByRole("button", { name: /Make something/ }));
    await user.click(
      screen.getByRole("button", { name: /Prepare an example result/ }),
    );
    await screen.findByText("The three moves", {}, { timeout: 2500 });

    const trigger = screen.getByRole("button", { name: "Keep this moving" });
    await user.click(trigger);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Close continuation choices" }),
      ).toHaveFocus(),
    );
    await user.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});
