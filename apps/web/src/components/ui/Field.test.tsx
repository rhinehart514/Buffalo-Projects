import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, it } from "vitest";

import { Field } from "./Field";
import { Input } from "./Input";
import { Select } from "./Select";
import { Textarea } from "./Textarea";

describe("field composition", () => {
  it("associates compound labels and descriptions with plain controls", () => {
    const inputRef = createRef<HTMLInputElement>();

    render(
      <>
        <Field.Root>
          <Field.Label>Email</Field.Label>
          <Input ref={inputRef} />
          <Field.Description>Used for account recovery.</Field.Description>
        </Field.Root>
        <Field.Root>
          <Field.Label>Project note</Field.Label>
          <Textarea rows={3} />
          <Field.Description>Visible only to collaborators.</Field.Description>
        </Field.Root>
        <Field.Root invalid>
          <Field.Label>Project URL</Field.Label>
          <Input />
          <Field.Error match>Enter a valid URL.</Field.Error>
        </Field.Root>
      </>,
    );

    expect(
      screen.getByRole("textbox", { name: "Email" }),
    ).toHaveAccessibleDescription("Used for account recovery.");
    expect(inputRef.current).toBe(
      screen.getByRole("textbox", { name: "Email" }),
    );
    expect(
      screen.getByRole("textbox", { name: "Project note" }),
    ).toHaveAccessibleDescription("Visible only to collaborators.");
    expect(
      screen.getByRole("textbox", { name: "Project URL" }),
    ).toHaveAccessibleDescription("Enter a valid URL.");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid URL.");
  });

  it("provides styled compound select parts without the legacy option adapter", async () => {
    const user = userEvent.setup();
    const items = {
      jobs: "Jobs",
      events: "Events",
    };

    render(
      <Field.Root>
        <Field.Label nativeLabel={false}>Layer</Field.Label>
        <Select.Root defaultValue="jobs" items={items}>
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
      </Field.Root>,
    );

    const select = screen.getByRole("combobox", { name: "Layer" });
    expect(select).toHaveTextContent("Jobs");
    await user.click(select);
    await user.click(await screen.findByRole("option", { name: "Events" }));
    expect(select).toHaveTextContent("Events");
  });

  it("supports grouped options through compound parts", async () => {
    const user = userEvent.setup();

    render(
      <Field.Root>
        <Field.Label nativeLabel={false}>Layer</Field.Label>
        <Select.Root
          defaultValue="jobs"
          items={{ jobs: "Jobs", events: "Events" }}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Group>
                  <Select.GroupLabel>Openings</Select.GroupLabel>
                  <Select.Item value="jobs">Jobs</Select.Item>
                  <Select.Item value="events">Events</Select.Item>
                </Select.Group>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </Field.Root>,
    );

    await user.click(screen.getByRole("combobox", { name: "Layer" }));
    expect(await screen.findByText("Openings")).toBeInTheDocument();
    expect(await screen.findByRole("option", { name: "Jobs" })).toBeVisible();
    expect(screen.getByRole("option", { name: "Events" })).toBeVisible();
  });
});
