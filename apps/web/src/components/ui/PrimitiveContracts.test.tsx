import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { Button, ButtonLink } from "./Button";
import { ToggleChip } from "./Chip";
import { Checkbox } from "./Checkbox";
import { RadioChoiceCard, RadioChoiceGroup } from "./ChoiceCard";
import { ConfirmDialog, Dialog } from "./Dialog";
import { Display } from "./Display";
import { Field } from "./Field";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./DropdownMenu";
import { Select } from "./Select";
import { EmptyState } from "./EmptyState";
import { FilterToggle } from "./Filter";
import { MaterialLayer } from "./MaterialLayer";
import { Popover } from "./Popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs";
import { Toggle } from "./toggle";
import { ToggleGroup, ToggleGroupItem } from "./toggle-group";
import { Switch } from "./Switch";
import { Input } from "./Input";

describe("shared primitive contracts", () => {
  it("keeps display typography semantic and exposes its scale", () => {
    render(
      <Display as="h1" size="xl">
        Build what should exist.
      </Display>,
    );

    const heading = screen.getByRole("heading", {
      level: 1,
      name: "Build what should exist.",
    });
    expect(heading).toHaveAttribute("data-slot", "display");
    expect(heading).toHaveAttribute("data-size", "xl");
  });

  it("gives empty and permission states explicit semantics and recovery", () => {
    const { rerender } = render(
      <EmptyState
        title="Nothing saved yet"
        description="Save a result from the Map."
        action={{ label: "Open the Map", href: "/" }}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Nothing saved yet" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Open the Map" })).toHaveAttribute(
      "href",
      "/",
    );

    rerender(
      <EmptyState
        variant="permission"
        title="Only the owner can publish this"
      />,
    );
    expect(
      screen
        .getByText("Only the owner can publish this")
        .closest('[data-slot="empty-state"]'),
    ).toHaveAttribute("data-variant", "permission");
  });

  it("makes material depth explicit instead of relying on route styling", () => {
    render(<MaterialLayer tone="strong">Temporary controls</MaterialLayer>);

    expect(screen.getByText("Temporary controls")).toHaveAttribute(
      "data-tone",
      "strong",
    );
  });

  it("exposes a radio choice selection to assistive technology", () => {
    render(
      <RadioChoiceGroup defaultValue="jobs">
        <RadioChoiceCard
          value="jobs"
          title="Jobs"
          description="Published openings"
        />
      </RadioChoiceGroup>,
    );

    expect(screen.getByRole("radio", { name: /Jobs/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("keeps loading actions named, busy, and unavailable", () => {
    render(<Button status="pending">Publishing</Button>);

    const button = screen.getByRole("button", { name: "Publishing" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("data-status", "pending");
    expect(button.querySelector(".animate-spin")).toHaveClass(
      "motion-reduce:animate-none",
    );
  });

  it("gives the default button a comfortable label and gutter", () => {
    render(<Button>Button</Button>);

    expect(screen.getByRole("button", { name: "Button" })).toHaveClass(
      "h-10",
      "px-4",
      "text-sm",
    );
  });

  it("keeps selection controls legible without changing their semantics", () => {
    render(
      <>
        <ToggleChip pressed>Jobs</ToggleChip>
        <FilterToggle pressed>Saved</FilterToggle>
      </>,
    );

    expect(screen.getByRole("button", { name: "Jobs" })).toHaveClass(
      "h-8",
      "px-3.5",
      "text-[0.8125rem]",
    );
    expect(screen.getByRole("button", { name: "Saved" })).toHaveClass(
      "h-10",
      "px-[1.125rem]",
      "text-sm",
    );
  });

  it("resolves an action with one stable success status", () => {
    const { rerender } = render(<Button status="pending">Save</Button>);

    const pending = screen.getByRole("button", { name: "Save" });
    expect(pending).toBeDisabled();
    expect(pending).toHaveTextContent("Save");

    rerender(<Button status="success">Save</Button>);

    const resolved = screen.getByRole("button", { name: "Save" });
    expect(resolved).toBeEnabled();
    expect(resolved).toHaveAttribute("data-status", "success");
    expect(resolved.querySelector("svg")).toBeInTheDocument();
  });

  it("keeps field descriptions attached while helper copy changes", () => {
    const { rerender } = render(
      <Field.Root>
        <Field.Label htmlFor="email">Email</Field.Label>
        <Input id="email" aria-describedby="email-hint" />
        <Field.Description id="email-description">
          Use the address you check most often.
        </Field.Description>
      </Field.Root>,
    );

    const input = screen.getByRole("textbox");
    expect(input).toHaveAttribute(
      "aria-describedby",
      "email-hint email-description",
    );
    expect(
      screen.getByText("Use the address you check most often."),
    ).toBeInTheDocument();

    rerender(
      <Field.Root invalid>
        <Field.Label htmlFor="email">Email</Field.Label>
        <Input id="email" aria-invalid />
        <Field.Error id="email-description" match>
          Enter a valid email address.
        </Field.Error>
      </Field.Root>,
    );

    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter a valid email address.",
    );
  });

  it("connects checkbox support and error copy to the control", () => {
    render(
      <Checkbox
        label="Keep this result"
        description="Saved on this device."
        error="Storage is unavailable."
      />,
    );

    const checkbox = screen.getByRole("checkbox", {
      name: "Keep this result",
    });
    expect(checkbox).toHaveAccessibleDescription(
      "Saved on this device. Storage is unavailable.",
    );
    expect(checkbox).toHaveAttribute("aria-invalid", "true");
  });

  it("composes a styled button onto a semantic link", () => {
    render(
      <ButtonLink href="/jobs">
        <span aria-hidden="true" data-testid="link-icon">
          Icon
        </span>
        Find work
      </ButtonLink>,
    );

    const link = screen.getByRole("link", { name: "Find work" });
    expect(link).toHaveAttribute("href", "/jobs");
    expect(link).toHaveAttribute("data-slot", "button-link");
    expect(link).toHaveTextContent("Icon");
    expect(link).toHaveTextContent("Find work");
  });

  it("keeps tabs and their panels connected through keyboard-ready values", async () => {
    const user = userEvent.setup();
    render(
      <Tabs defaultValue="first">
        <TabsList aria-label="Examples">
          <TabsTrigger value="first">First</TabsTrigger>
          <TabsTrigger value="second">Second</TabsTrigger>
        </TabsList>
        <TabsContent value="first">First panel</TabsContent>
        <TabsContent value="second">Second panel</TabsContent>
      </Tabs>,
    );

    expect(screen.getByRole("tab", { name: "First" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      screen.getByRole("tablist").querySelector('[data-slot="tabs-indicator"]'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Second" }));
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Second panel");

    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "First" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("First panel");
  });

  it("supports controlled tabs and standalone toggle state", async () => {
    const user = userEvent.setup();
    function Harness() {
      const [tab, setTab] = useState("first");
      const [pressed, setPressed] = useState(false);
      return (
        <>
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList aria-label="Controlled examples">
              <TabsTrigger value="first">Controlled first</TabsTrigger>
              <TabsTrigger value="second">Controlled second</TabsTrigger>
            </TabsList>
            <TabsContent value="first">Controlled first panel</TabsContent>
            <TabsContent value="second">Controlled second panel</TabsContent>
          </Tabs>
          <Toggle pressed={pressed} onPressedChange={setPressed}>
            Pin result
          </Toggle>
        </>
      );
    }

    render(<Harness />);
    await user.click(screen.getByRole("tab", { name: "Controlled second" }));
    expect(screen.getByRole("tabpanel")).toHaveTextContent(
      "Controlled second panel",
    );
    const toggle = screen.getByRole("button", { name: "Pin result" });
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
  });

  it("adapts the single-value toggle group API onto Base UI", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <ToggleGroup type="single" onValueChange={onValueChange}>
        <ToggleGroupItem value="compact">Compact</ToggleGroupItem>
        <ToggleGroupItem value="comfortable">Comfortable</ToggleGroupItem>
      </ToggleGroup>,
    );

    await user.click(screen.getByRole("button", { name: "Comfortable" }));
    expect(onValueChange).toHaveBeenLastCalledWith("comfortable");

    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("button", { name: "Compact" })).toHaveFocus();
  });

  it("supports controlled and uncontrolled form primitives", async () => {
    const user = userEvent.setup();
    const onSelectChange = vi.fn();

    function ControlledSwitch() {
      const [checked, setChecked] = useState(false);
      return (
        <Switch checked={checked} onChange={setChecked} label="Public result" />
      );
    }

    render(
      <>
        <ControlledSwitch />
        <Switch defaultChecked label="Saved locally" />
        <Checkbox defaultChecked aria-label="Include source" />
        <Field.Root>
          <Field.Label nativeLabel={false}>Layer</Field.Label>
          <Select.Root
            defaultValue="jobs"
            items={{ jobs: "Jobs", events: "Events" }}
            onValueChange={(value) => onSelectChange(value)}
          >
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Item value="jobs">Jobs</Select.Item>
                  <Select.Item value="events">Events</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Field.Root>
      </>,
    );

    const controlledSwitch = screen.getByRole("switch", {
      name: "Public result",
    });
    await user.click(controlledSwitch);
    expect(controlledSwitch).toBeChecked();
    expect(screen.getByRole("switch", { name: "Saved locally" })).toBeChecked();

    const checkbox = screen.getByRole("checkbox", { name: "Include source" });
    expect(checkbox).toBeChecked();
    await user.click(checkbox);
    expect(checkbox).not.toBeChecked();

    const select = screen.getByRole("combobox", { name: "Layer" });
    expect(select).toHaveTextContent("Jobs");
    await user.click(select);
    await user.click(await screen.findByRole("option", { name: "Events" }));
    expect(onSelectChange).toHaveBeenLastCalledWith("events");
    expect(select).toHaveTextContent("Events");
  });

  it("restores focus and dismisses composed dialogs and menus", async () => {
    const user = userEvent.setup();
    const onMenuSelect = vi.fn();
    render(
      <>
        <Dialog.Root>
          <Dialog.Trigger render={<Button>Open details</Button>} />
          <Dialog.Portal>
            <Dialog.Backdrop />
            <Dialog.Popup>
              <Dialog.Title>Source details</Dialog.Title>
              <Dialog.Description>Current source evidence.</Dialog.Description>
              <Dialog.Close render={<Button>Done</Button>} />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button>More actions</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onSelect={onMenuSelect}>
              Copy source
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </>,
    );

    const dialogTrigger = screen.getByRole("button", { name: "Open details" });
    await user.click(dialogTrigger);
    expect(await screen.findByRole("dialog")).toHaveAccessibleDescription(
      "Current source evidence.",
    );
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(dialogTrigger).toHaveFocus();

    const menuTrigger = screen.getByRole("button", { name: "More actions" });
    await user.click(menuTrigger);
    const item = await screen.findByRole("menuitem", { name: "Copy source" });
    await user.keyboard("{ArrowDown}");
    expect(item).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menuitem")).not.toBeInTheDocument();
    expect(menuTrigger).toHaveFocus();
  });

  it("positions and dismisses rich contextual popovers", async () => {
    const user = userEvent.setup();
    render(
      <Popover.Root>
        <Popover.Trigger>Explore</Popover.Trigger>
        <Popover.Content>
          <Popover.Title>Explore Buffalo Projects</Popover.Title>
          <Popover.Description>
            Choose another public surface.
          </Popover.Description>
          <a href="/spaces">Spaces</a>
        </Popover.Content>
      </Popover.Root>,
    );

    const trigger = screen.getByRole("button", { name: "Explore" });
    await user.click(trigger);
    const popover = await screen.findByRole("dialog", {
      name: "Explore Buffalo Projects",
    });
    expect(popover).toHaveAccessibleDescription(
      "Choose another public surface.",
    );
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("reports controlled confirmation dismissal through the public API", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Remove saved result?"
        description="The public source remains available."
        onConfirm={vi.fn()}
      />,
    );

    expect(screen.getByRole("dialog")).toHaveAccessibleName(
      "Remove saved result?",
    );
    expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
      "The public source remains available.",
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
  });
});
