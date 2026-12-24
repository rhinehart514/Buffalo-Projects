import { describe, expect, it } from "vitest";

import { placeInspector } from "./placeInspector";

describe("where the inspector floats", () => {
  // 1440 wide: days from 336 to 1416, a 288-wide inspector, a 56-tall bar.
  const frame = {
    width: 288,
    leftEdge: 336,
    rightEdge: 1416,
    barBottom: 56,
    canFlip: true,
  };

  it("sits under the page bar, never behind it", () => {
    expect(placeInspector({ ...frame, card: null }).below).toBe(56);
    expect(placeInspector({ ...frame, card: null, barBottom: -4 }).below).toBe(
      0,
    );
  });

  it("floats away from the picked card", () => {
    // Sunday's column of seven: under the right-hand inspector.
    expect(
      placeInspector({ ...frame, card: { left: 1110, right: 1260 } }).side,
    ).toBe("left");
    // Wednesday's: clear of the right edge.
    expect(
      placeInspector({ ...frame, card: { left: 345, right: 480 } }).side,
    ).toBe("right");
    // The last of three weekend columns, which the old day-index rule missed.
    expect(
      placeInspector({ ...frame, card: { left: 1060, right: 1410 } }).side,
    ).toBe("left");
  });

  it("stays right where the screen is too narrow to flip", () => {
    expect(
      placeInspector({
        ...frame,
        canFlip: false,
        card: { left: 1110, right: 1260 },
      }).side,
    ).toBe("right");
  });
});
