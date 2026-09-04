import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { RemovableTag, Tag, ToggleChip } from "./Chip";
import {
  CheckboxChoiceCard,
  RadioChoiceCard,
  RadioChoiceGroup,
} from "./ChoiceCard";
import { FilterToggle, FilterToggleGroup } from "./Filter";
import { SegmentedControl } from "./SegmentedControl";

describe("selection component contracts", () => {
  it("keeps labels distinct from interactive selection", async () => {
    const user = userEvent.setup();

    render(
      <>
        <Tag>Buffalo</Tag>
        <ToggleChip>Jobs</ToggleChip>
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
      <RemovableTag onRemove={onRemove} removeLabel="Remove TypeScript">
        TypeScript
      </RemovableTag>,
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
          <FilterToggle value="all">All</FilterToggle>
          <FilterToggle value="open">Open now</FilterToggle>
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
