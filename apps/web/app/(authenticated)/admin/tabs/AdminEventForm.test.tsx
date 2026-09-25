import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { recordFormFields } from "@/events/recordForm";

import { AdminEventForm } from "./AdminEventForm";

describe("admin event form", () => {
  it("renders one input per schema field with the schema's labels", () => {
    render(
      <AdminEventForm initial={null} onSave={vi.fn()} onCancel={vi.fn()} />,
    );
    for (const field of recordFormFields()) {
      // A checkbox labels both its visible control and its native input.
      expect(
        screen.getAllByLabelText(field.label, { exact: false }).length,
      ).toBeGreaterThan(0);
    }
    expect(screen.getByLabelText(/Source link/)).toHaveAttribute("type", "url");
    expect(screen.getByLabelText(/Start date/)).toHaveAttribute("type", "date");
  });

  it("shows the schema's messages and saves only a valid record", async () => {
    const onSave = vi.fn(async () => null);
    const user = userEvent.setup();
    render(
      <AdminEventForm initial={null} onSave={onSave} onCancel={vi.fn()} />,
    );

    await user.click(screen.getByRole("button", { name: "Add event" }));
    expect(screen.getByText("Enter the event name")).toBeInTheDocument();
    expect(screen.getByText("Use a full https:// link")).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    await user.type(
      screen.getByLabelText(/Event id/),
      "pitch-night-2026-10-14",
    );
    await user.type(screen.getByLabelText(/Event name/), "Pitch Night");
    await user.type(screen.getByLabelText(/Event family/), "Pitch Night");
    await user.type(screen.getByLabelText(/^Host/), "43North");
    await user.type(
      screen.getByLabelText(/Source link/),
      "https://example.org/pitch",
    );
    await user.click(screen.getByRole("button", { name: "Add event" }));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "pitch-night-2026-10-14",
        name: "Pitch Night",
        startDate: null,
        feedId: null,
        isRecurring: false,
      }),
    );
  });

  it("shows field errors the server returns", async () => {
    const user = userEvent.setup();
    render(
      <AdminEventForm
        initial={{
          id: "published-csv-row",
          name: "Row",
          eventFamily: "Row",
          type: "",
          status: "upcoming",
          dateOrCadence: "",
          host: "Host",
          venue: "",
          audience: "",
          sourceUrl: "https://example.org",
          imagePath: null,
          imageAlt: null,
          imageSourceUrl: null,
          startDate: null,
          isRecurring: false,
          feedId: null,
        }}
        onSave={async () => ({
          id: "Another published event already uses this id",
        })}
        onCancel={vi.fn()}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Save event" }));
    expect(
      await screen.findByText("Another published event already uses this id"),
    ).toBeInTheDocument();
  });
});
