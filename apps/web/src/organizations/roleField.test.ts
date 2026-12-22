import { describe, expect, it } from "vitest";

import type { OpenRole } from "./openRolesRead";
import {
  ageWords,
  daysUpLabel,
  MAX_ROWS,
  marksInBand,
  roleAge,
  roleField,
} from "./roleField";

const role = (id: string, over: Partial<OpenRole> = {}): OpenRole => ({
  id,
  key: id,
  title: `Role ${id}`,
  href: `/jobs/${id}`,
  jobId: id,
  place: "Buffalo, NY",
  days: 10,
  floor: false,
  returns: 0,
  pay: null,
  postedAt: null,
  applyHref: null,
  said: null,
  ...over,
});

const options = {
  spanDays: 30,
  unreadDays: [] as number[],
  preferredDaysPerColumn: 1,
};

describe("roleField", () => {
  it("puts newest on the left, one column a day, stacking roles from the baseline", () => {
    const field = roleField(
      [role("a", { days: 0 }), role("b", { days: 0 }), role("c", { days: 5 })],
      options,
    );
    const at = Object.fromEntries(
      field.marks.map((mark) => [mark.role.id, [mark.column, mark.row]]),
    );
    expect(at).toEqual({ a: [0, 0], b: [0, 1], c: [5, 0] });
    expect(field.dayColumns).toBe(31);
    expect(field.floorStart).toBeNull();
    expect(field.columns).toBe(31);
  });

  it("gathers roles up before reading began in their own block, never placed by date", () => {
    const field = roleField(
      [
        role("a", { days: 3 }),
        role("f1", { days: 90, floor: true }),
        role("f2", { days: 90, floor: true }),
      ],
      options,
    );
    expect(field.floorStart).toBe(field.dayColumns + 2);
    const floors = field.marks.filter((mark) => mark.age === "floor");
    expect(floors.every((mark) => mark.column >= field.floorStart!)).toBe(true);
    expect(field.columns).toBe(field.floorStart! + 1);
  });

  it("leaves roles with no age off the field", () => {
    const field = roleField(
      [role("a", { days: null }), role("b", { days: 2 })],
      options,
    );
    expect(field.marks.map((mark) => mark.role.id)).toEqual(["b"]);
  });

  it("covers more days a column, a week on a phone, before a column gets too tall", () => {
    const many = Array.from({ length: MAX_ROWS * 3 }, (_, i) =>
      role(`r${i}`, { days: 4 }),
    );
    const wide = roleField(many, options);
    expect(wide.daysPerColumn).toBeGreaterThan(1);
    expect(wide.rows).toBeLessThanOrEqual(MAX_ROWS * 3);
    const narrow = roleField([role("a", { days: 9 })], {
      ...options,
      preferredDaysPerColumn: 7,
    });
    expect(narrow.daysPerColumn).toBe(7);
    expect(narrow.marks[0]?.column).toBe(1);
  });

  it("widens the floor block instead of growing it tall", () => {
    const floors = Array.from({ length: MAX_ROWS * 2 + 1 }, (_, i) =>
      role(`f${i}`, { days: 90, floor: true }),
    );
    const field = roleField(floors, options);
    expect(field.rows).toBeLessThanOrEqual(MAX_ROWS);
    expect(field.columns - field.floorStart!).toBe(3);
  });

  it("marks the columns on which no read ran, not the employer's quiet days", () => {
    const field = roleField([role("a", { days: 1 })], {
      ...options,
      spanDays: 6,
      unreadDays: [2, 3],
    });
    expect(field.unreadColumns).toEqual([2, 3]);
    const weeks = roleField([role("a", { days: 1 })], {
      spanDays: 13,
      unreadDays: [0, 1, 2, 3, 4, 5, 6],
      preferredDaysPerColumn: 7,
    });
    expect(weeks.unreadColumns).toEqual([0]);
  });

  it("picks the marks inside a stretch of columns", () => {
    const field = roleField(
      [
        role("a", { days: 1 }),
        role("b", { days: 4 }),
        role("f", { days: 90, floor: true }),
      ],
      options,
    );
    expect(
      marksInBand(field, { from: 0, to: 2 }).map((mark) => mark.role.id),
    ).toEqual(["a"]);
    expect(
      marksInBand(field, {
        from: field.floorStart!,
        to: field.columns - 1,
      }).map((mark) => mark.role.id),
    ).toEqual(["f"]);
  });
});

describe("how a role's age reads", () => {
  it("calls a role under a week new, and a floor a floor", () => {
    expect(roleAge(role("a", { days: 6 }))).toBe("new");
    expect(roleAge(role("a", { days: 7 }))).toBe("open");
    expect(roleAge(role("a", { days: 90, floor: true }))).toBe("floor");
  });

  it("says a floor is a floor", () => {
    expect(ageWords(role("a", { days: 0 }))).toBe("Today");
    expect(ageWords(role("a", { days: 1 }))).toBe("1 day");
    expect(ageWords(role("a", { days: 12 }))).toBe("12 days");
    expect(ageWords(role("a", { days: 91, floor: true }))).toBe("91+ days");
    expect(ageWords(role("a", { days: null }))).toBeNull();
    expect(
      daysUpLabel(role("a", { days: 12 }), "2026-08-10T12:00:00.000Z"),
    ).toBe("Up 12 days");
    expect(
      daysUpLabel(
        role("a", { days: 91, floor: true }),
        "2026-08-10T12:00:00.000Z",
      ),
    ).toBe("Up since before Aug 10");
    expect(daysUpLabel(role("a", { days: 0 }), null)).toBe("Up today");
    expect(daysUpLabel(role("a", { days: null }), null)).toBeNull();
  });
});
