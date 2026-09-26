// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ChatDiscovery } from "./ChatDiscovery";
import { discover } from "../discover";
import { fixtureReader, fixtureTime } from "../tests/fixtures";

afterEach(cleanup);

describe("Buffalo chat presentation", () => {
  it("starts with a conversational prompt and examples", () => {
    render(<ChatDiscovery />);
    expect(
      screen.getByText("What are you trying to make happen?", { exact: false }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", { name: "Message Buffalo" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /I know CAD/ })).toHaveAttribute(
      "data-variant",
      "ghost",
    );
    expect(
      screen.getByRole("button", { name: "Send message" }),
    ).toHaveAttribute("data-slot", "button");
    expect(screen.getByText(/keeps the sources attached/i)).toBeInTheDocument();
  });

  it("renders a user turn and grounded assistant results", async () => {
    const user = userEvent.setup();
    const chat = vi.fn(async (input) => {
      const discovery = await discover(input, {
        reader: fixtureReader(),
        now: () => fixtureTime,
      });
      return {
        answer: "I found a current source-backed place to start.",
        citations: discovery.matches
          .slice(0, 1)
          .map((match) => match.record.id),
        discovery,
        mode: "model" as const,
        model: "synthetic-model",
      };
    });
    render(<ChatDiscovery chat={chat} />);
    const composer = screen.getByRole("textbox", { name: "Message Buffalo" });
    await user.type(composer, "CAD hardware");
    await user.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByText("CAD hardware")).toBeInTheDocument();
    expect(
      await screen.findByText(
        "I found a current source-backed place to start.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "CAD help for a sensor enclosure" }),
    ).toBeInTheDocument();
    expect(screen.getByText("AI-assisted")).toBeInTheDocument();
    expect(chat).toHaveBeenCalledWith(
      expect.objectContaining({ allowExternalProcessing: false }),
    );
  });
});
