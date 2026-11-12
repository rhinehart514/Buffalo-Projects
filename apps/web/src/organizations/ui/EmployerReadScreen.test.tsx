import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { EmployerReadView } from "../employerRead";

import { EmployerReadSheet } from "./EmployerReadScreen";

const question = (
  key: string,
  over: Partial<EmployerReadView["questions"][number]> = {},
) => ({
  key,
  title: `Role ${key}`,
  why: `Up 70 days · ${key}`,
  answer: null,
  answeredAt: null,
  ...over,
});

const view = (count: number, asked = Math.min(8, count)): EmployerReadView => ({
  organizationName: "Moog",
  asked,
  questions: Array.from({ length: count }, (_, i) => question(`r${i}`)),
  expiresAt: "2026-12-10T12:00:00.000Z",
  askAgainDays: 30,
});

const published = (next: EmployerReadView) => vi.fn().mockResolvedValue(next);

describe("the employer's reply", () => {
  it("asks about the first few, and keeps the rest behind a button", () => {
    render(
      <EmployerReadSheet view={view(11)} onPublish={published(view(11))} />,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Are these 8 Moog roles still open?",
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(8);
    fireEvent.click(
      screen.getByRole("button", { name: "3 more, if you have a minute" }),
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(11);
    expect(
      screen.getByText(/Nothing is public until you publish/u),
    ).toBeInTheDocument();
    expect(screen.getByText(/then we ask again/u)).toBeInTheDocument();
  });

  it("answers by pointer, previews the exact line, and publishes only what changed", async () => {
    const after: EmployerReadView = {
      ...view(2),
      questions: [
        question("r0", {
          answer: "filled",
          answeredAt: "2026-11-10T17:00:00.000Z",
        }),
        question("r1"),
      ],
    };
    const onPublish = published(after);
    render(<EmployerReadSheet view={view(2)} onPublish={onPublish} />);
    const publish = screen.getByRole("button", { name: "Publish" });
    expect(publish).toBeDisabled();

    const first = screen.getAllByRole("listitem")[0]!;
    fireEvent.click(within(first).getByRole("button", { name: /Filled/u }));
    expect(
      within(first).getByText(/^Moog said \w{3} \d+: filled\.$/u),
    ).toBeInTheDocument();
    expect(screen.getByText("1 change")).toBeInTheDocument();

    fireEvent.click(publish);
    await waitFor(() =>
      expect(
        screen.getByText(/Published\. It shows on Moog’s page/u),
      ).toBeInTheDocument(),
    );
    expect(onPublish).toHaveBeenCalledWith({ r0: "filled" });
    expect(screen.getByRole("button", { name: "Publish" })).toBeDisabled();
    expect(
      within(first).getByText("Moog said Nov 10: filled."),
    ).toBeInTheDocument();
  });

  it("answers by key, moves with j and k, and presses the same key again to take it back", () => {
    render(<EmployerReadSheet view={view(3)} onPublish={published(view(3))} />);
    const rows = screen.getAllByRole("listitem");
    const pressed = (row: HTMLElement) =>
      within(row)
        .getAllByRole("button")
        .filter((button) => button.getAttribute("aria-pressed") === "true")
        .map((button) => button.textContent?.replace(/^\d/u, ""));

    fireEvent.keyDown(document.body, { key: "1" });
    expect(pressed(rows[0]!)).toEqual(["Still hiring"]);
    // Answering by key moves on to the next role.
    expect(within(rows[1]!).getAllByRole("button")[0]).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: "3" });
    expect(pressed(rows[1]!)).toEqual(["Always hiring"]);

    fireEvent.keyDown(document.activeElement!, { key: "k" });
    expect(within(rows[1]!).getAllByRole("button")[0]).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: "k" });
    fireEvent.keyDown(document.activeElement!, { key: "1" });
    expect(pressed(rows[0]!)).toEqual([]);
    fireEvent.keyDown(document.activeElement!, { key: "j" });
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(within(rows[2]!).getAllByRole("button")[0]).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: "2" });
    expect(pressed(rows[2]!)).toEqual(["Filled"]);
  });

  it("leaves page scrolling alone outside the list, and typing alone in a field", () => {
    render(
      <>
        <input aria-label="note" />
        <EmployerReadSheet view={view(2)} onPublish={published(view(2))} />
      </>,
    );
    const down = fireEvent.keyDown(document.body, { key: "ArrowDown" });
    expect(down).toBe(true);
    fireEvent.keyDown(screen.getByLabelText("note"), { key: "1" });
    expect(screen.getByText(/Nothing is public/u)).toBeInTheDocument();
    expect(screen.queryByText(/1 change/u)).not.toBeInTheDocument();
  });

  it("shows what is already published, and publishes a withdrawal", async () => {
    const start: EmployerReadView = {
      ...view(1),
      questions: [
        question("r0", {
          answer: "still_hiring",
          answeredAt: "2026-11-02T17:00:00.000Z",
        }),
      ],
    };
    const onPublish = published({ ...start, questions: [question("r0")] });
    render(<EmployerReadSheet view={start} onPublish={onPublish} />);
    expect(
      screen.getByText("Moog said Nov 2: still hiring."),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Is this Moog role still open?",
    );
    fireEvent.click(screen.getByRole("button", { name: /Still hiring/u }));
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    await waitFor(() => expect(onPublish).toHaveBeenCalledWith({ r0: null }));
  });

  it("says so when publishing fails, and lets the person try again", async () => {
    const onPublish = vi.fn().mockRejectedValueOnce(new Error("down"));
    render(<EmployerReadSheet view={view(1)} onPublish={onPublish} />);
    fireEvent.click(screen.getByRole("button", { name: /Filled/u }));
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    expect(
      await screen.findByText("That didn’t go through. Try again."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Publish" })).toBeEnabled();
  });
});
