import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { Toggle } from "./toggle";
import { Tag } from "./Tag";
import {
  CheckboxChoiceCard,
  RadioChoiceCard,
  RadioChoiceGroup,
} from "./ChoiceCard";
import { FilterToggleGroup } from "./Filter";
import { SegmentedControl } from "./SegmentedControl";

describe("selection component contracts", () => {
  it("preserves the filter and chip treatments through one toggle API", async () => {
    const user = userEvent.setup();
    const ref = createRef<HTMLButtonElement>();
    render(
      <>
        <Toggle variant="filter" ref={ref} className="caller-filter">
          All sources
        </Toggle>
        <Toggle variant="filter" size="sm">
          Open now
        </Toggle>
        <Toggle variant="chip" disabled>
          Verified
        </Toggle>
      </>,
    );

    const filter = screen.getByRole("button", { name: "All sources" });
    expect(ref.current).toBe(filter);
    expect(filter).toHaveAttribute("data-slot", "filter-toggle");
    expect(filter).toHaveClass(
      "ui-selection",
      "h-auto",
      "p-6",
      "ui-size-md",
      "text-body",
      "caller-filter",
    );
    const small = screen.getByRole("button", { name: "Open now" });
    expect(small).toHaveClass("ui-size-sm");
    expect(small).not.toHaveClass("text-body");
    const chip = screen.getByRole("button", { name: "Verified" });
    expect(chip).toHaveAttribute("data-slot", "toggle-chip");
    expect(chip).toHaveClass(
      "ui-tag",
      "ui-selection",
      "h-auto",
      "p-6",
      "ui-size-sm",
    );
    expect(chip).toBeDisabled();
    await user.click(filter);
    expect(filter).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps labels distinct from interactive selection", async () => {
    const user = userEvent.setup();

    render(
      <>
        <Tag>Buffalo</Tag>
        <Toggle variant="chip">Jobs</Toggle>
      </>,
    );

    expect(screen.queryByRole("button", { name: "Buffalo" })).toBeNull();
    const toggle = screen.getByRole("button", { name: "Jobs" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
  });

  it("gives removable tags one named action", async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();

    render(
      <Tag onRemove={onRemove} removeLabel="Remove TypeScript">
        TypeScript
      </Tag>,
    );

    await user.click(screen.getByRole("button", { name: "Remove TypeScript" }));
    expect(onRemove).toHaveBeenCalledOnce();
  });

  it("uses native radio-group selection semantics", async () => {
    const user = userEvent.setup();

    function Example() {
      const [value, setValue] = useState("private");
      return (
        <RadioChoiceGroup
          aria-label="Visibility"
          value={value}
          onValueChange={setValue}
        >
          <RadioChoiceCard value="private" title="Private" />
          <RadioChoiceCard value="public" title="Public" />
        </RadioChoiceGroup>
      );
    }

    render(<Example />);

    const privateChoice = screen.getByRole("radio", { name: "Private" });
    const publicChoice = screen.getByRole("radio", { name: "Public" });
    expect(privateChoice).toBeChecked();

    await user.click(publicChoice);
    expect(publicChoice).toBeChecked();
    expect(privateChoice).not.toBeChecked();
  });

  it("moves an exclusive segmented control through native radio choices", async () => {
    const user = userEvent.setup();

    function Example() {
      const [value, setValue] = useState("all");
      return (
        <SegmentedControl
          label="Map lens"
          options={[
            { value: "all", label: "All" },
            { value: "jobs", label: "Jobs" },
            { value: "events", label: "Events" },
          ]}
          value={value}
          onValueChange={setValue}
        />
      );
    }

    render(<Example />);

    const all = screen.getByRole("radio", { name: "All" });
    const jobs = screen.getByRole("radio", { name: "Jobs" });
    expect(all).toBeChecked();

    await user.click(jobs);
    expect(jobs).toBeChecked();
    expect(all).not.toBeChecked();

    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Events" })).toBeChecked();
  });

  it("keeps independent choices and filters explicit", async () => {
    const user = userEvent.setup();

    function Example() {
      const [filter, setFilter] = useState("all");
      return (
        <FilterToggleGroup value={filter} onValueChange={setFilter}>
          <Toggle variant="filter" value="all">
            All
          </Toggle>
          <Toggle variant="filter" value="open">
            Open now
          </Toggle>
        </FilterToggleGroup>
      );
    }

    render(
      <>
        <CheckboxChoiceCard title="Email updates" />
        <Example />
      </>,
    );

    const checkbox = screen.getByRole("checkbox", { name: "Email updates" });
    const filter = screen.getByRole("button", { name: "Open now" });

    await user.click(checkbox);
    await user.click(filter);

    expect(checkbox).toBeChecked();
    expect(filter).toHaveAttribute("aria-pressed", "true");
  });
});
