import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { Combobox } from "./Combobox";
import { Disclosure } from "./Disclosure";
import { SegmentedControl } from "./SegmentedControl";
import {
  Tabs,
  TabsContent,
  TabsIndicator,
  TabsList,
  TabsTrigger,
} from "./Tabs";

describe("selection and disclosure primitives", () => {
  it("moves between related tab panels", async () => {
    const user = userEvent.setup();
    render(
      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">All jobs</TabsTrigger>
          <TabsTrigger value="saved">Saved</TabsTrigger>
          <TabsIndicator />
        </TabsList>
        <TabsContent value="all">All jobs panel</TabsContent>
        <TabsContent value="saved">Saved jobs panel</TabsContent>
      </Tabs>,
    );

    expect(screen.getByText("All jobs panel")).toBeVisible();
    await user.click(screen.getByRole("tab", { name: "Saved" }));
    expect(screen.getByText("Saved jobs panel")).toBeVisible();
  });

  it("keeps a segmented choice selected instead of allowing no status", async () => {
    const user = userEvent.setup();

    function StatusControl() {
      const [value, setValue] = useState<"active" | "paused">("active");
      return (
        <SegmentedControl
          aria-label="Project Status"
          value={value}
          onValueChange={setValue}
          options={[
            { value: "active", label: "Active" },
            { value: "paused", label: "Paused" },
          ]}
        />
      );
    }

    render(<StatusControl />);
    const paused = screen.getByRole("button", { name: "Paused" });
    await user.click(paused);
    expect(paused).toHaveAttribute("aria-pressed", "true");
    await user.click(paused);
    expect(paused).toHaveAttribute("aria-pressed", "true");
  });

  it("exposes important explanation content through a real disclosure button", async () => {
    const user = userEvent.setup();
    render(
      <Disclosure title="Why shown" summary="Reason and uncertainty">
        Confirmed facts and missing evidence.
      </Disclosure>,
    );

    const trigger = screen.getByRole("button", { name: /Why shown/i });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByText("Confirmed facts and missing evidence."),
    ).toBeVisible();
  });

  it("selects a filterable option through the combobox", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <Combobox
        label="Location"
        options={[
          { value: "buffalo", label: "Buffalo · in person" },
          { value: "remote", label: "Remote from WNY" },
        ]}
        onValueChange={onValueChange}
      />,
    );

    const input = screen.getByRole("combobox", { name: "Location" });
    await user.click(input);
    await user.type(input, "Buffalo");
    await user.click(
      await screen.findByRole("option", { name: "Buffalo · in person" }),
    );
    expect(onValueChange).toHaveBeenCalledWith("buffalo");
  });
});
