import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { stashDoorSaid } from "./client";
import { DOOR_SAID_STORAGE_KEY } from "./contracts";
import { DoorSaid } from "./DoorSaid";

describe("DoorSaid", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("says a line left for a full page load, once", () => {
    window.sessionStorage.setItem(DOOR_SAID_STORAGE_KEY, "You're on the list.");
    render(<DoorSaid />);
    expect(screen.getByRole("status")).toHaveTextContent("You're on the list.");
    expect(window.sessionStorage.getItem(DOOR_SAID_STORAGE_KEY)).toBeNull();
  });

  it("says a line stashed while it is already mounted, as after a client navigation", () => {
    render(<DoorSaid />);
    expect(screen.queryByRole("status")).toBeNull();
    act(() => stashDoorSaid("Asked Kaleida Health."));
    expect(screen.getByRole("status")).toHaveTextContent("Asked Kaleida Health.");
    expect(window.sessionStorage.getItem(DOOR_SAID_STORAGE_KEY)).toBeNull();
  });
});
