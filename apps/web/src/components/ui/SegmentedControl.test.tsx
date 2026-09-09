import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { SegmentedControl } from "./SegmentedControl";

function Example() {
  const [value, setValue] = useState("all");
  return (
    <SegmentedControl
      label="Results"
      options={[
        { value: "all", label: "All" },
        { value: "jobs", label: "Jobs" },
      ]}
      value={value}
      onValueChange={setValue}
    />
  );
}

describe("SegmentedControl input motion", () => {
  it("slides on pointer input and switches immediately with the keyboard", async () => {
    const user = userEvent.setup();
    const { container } = render(<Example />);
    const group = screen.getByRole("radiogroup", { name: "Results" });
    await user.click(screen.getByRole("radio", { name: "Jobs" }));
    expect(group).toHaveAttribute("data-pointer-motion", "true");
    expect(screen.getByRole("radio", { name: "Jobs" })).toBeChecked();
    expect(
      container.querySelector('[data-slot="segmented-control-thumb"]'),
    ).toHaveStyle({ transform: "translateX(100%)" });
    await user.keyboard("{ArrowLeft}");
    expect(group).not.toHaveAttribute("data-pointer-motion");
    expect(screen.getByRole("radio", { name: "All" })).toBeChecked();
    expect(
      container.querySelector('[data-slot="segmented-control-thumb"]'),
    ).toHaveStyle({ transform: "translateX(0%)" });
  });
});
