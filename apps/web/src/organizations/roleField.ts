import type { OpenRole } from "./openRolesRead";

import { shortDay } from "@/organizationRecord/employerAnswer";

/**
 * The field behind an Organization's open roles: one square per role, placed
 * by how long the posting has been up. Pure layout, in whole cells; the view
 * decides how big a cell is.
 */

/** Tallest a column of squares may grow before a column covers more days. */
export const MAX_ROWS = 30;
/** Empty columns between the days and the block of roles up before reading began. */
const FLOOR_GAP = 2;

export type RoleAge = "new" | "open" | "floor";

/** Up less than a week is new. */
export const NEW_DAYS = 7;

export function roleAge(role: OpenRole): RoleAge {
  if (role.floor) {
    return "floor";
  }
  return role.days !== null && role.days < NEW_DAYS ? "new" : "open";
}

export interface FieldMark {
  readonly role: OpenRole;
  /** Left to right; days run newest to oldest, then the floor block. */
  readonly column: number;
  /** Up from the baseline. */
  readonly row: number;
  readonly age: RoleAge;
}

export interface RoleField {
  readonly marks: readonly FieldMark[];
  readonly daysPerColumn: number;
  /** Columns holding days. */
  readonly dayColumns: number;
  /** First column of the block of roles up before reading began; null when it is empty. */
  readonly floorStart: number | null;
  readonly columns: number;
  readonly rows: number;
  /** Day columns on which no read ran, so an empty column says nothing about the employer. */
  readonly unreadColumns: readonly number[];
}

interface FieldOptions {
  /** Days the field reaches back, newest read to oldest. */
  readonly spanDays: number;
  /** Days with no read, counted back from the newest read. */
  readonly unreadDays: readonly number[];
  /** What the screen would like: a day per column wide, a week narrow. */
  readonly preferredDaysPerColumn: number;
}

const WIDTHS = [1, 2, 3, 7, 14] as const;

function layout(
  roles: readonly OpenRole[],
  options: FieldOptions,
  daysPerColumn: number,
): RoleField {
  const dayColumns = Math.max(
    1,
    Math.ceil((options.spanDays + 1) / daysPerColumn),
  );
  const dated = roles
    .filter((role) => !role.floor && role.days !== null)
    .sort(
      (left, right) =>
        left.days! - right.days! || left.title.localeCompare(right.title),
    );
  const floors = roles.filter((role) => role.floor);

  const heights = new Map<number, number>();
  const marks: FieldMark[] = dated.map((role) => {
    const column = Math.min(
      dayColumns - 1,
      Math.floor(role.days! / daysPerColumn),
    );
    const row = heights.get(column) ?? 0;
    heights.set(column, row + 1);
    return { role, column, row, age: roleAge(role) };
  });

  const dayRows = Math.max(0, ...heights.values());
  const floorWidth = Math.max(1, Math.ceil(floors.length / MAX_ROWS));
  const floorStart = floors.length > 0 ? dayColumns + FLOOR_GAP : null;
  floors.forEach((role, index) => {
    marks.push({
      role,
      column: floorStart! + (index % floorWidth),
      row: Math.floor(index / floorWidth),
      age: "floor",
    });
  });
  const floorRows = Math.ceil(floors.length / floorWidth);

  const unread = new Set(options.unreadDays);
  const unreadColumns: number[] = [];
  for (let column = 0; column < dayColumns; column += 1) {
    const days = Array.from(
      { length: daysPerColumn },
      (_, i) => column * daysPerColumn + i,
    );
    if (days.every((day) => day > options.spanDays || unread.has(day))) {
      unreadColumns.push(column);
    }
  }

  return {
    marks,
    daysPerColumn,
    dayColumns,
    floorStart,
    columns: floorStart === null ? dayColumns : floorStart + floorWidth,
    rows: Math.max(dayRows, floorRows),
    unreadColumns,
  };
}

/**
 * Places the roles. Starts at the preferred days per column and widens the
 * columns only while a column would stand taller than `MAX_ROWS`. Roles up
 * before reading began share one block at the right, because their true age
 * is unknown and placing them by date would overstate what we saw. Roles
 * with no age at all are not on the field.
 */
export function roleField(
  roles: readonly OpenRole[],
  options: FieldOptions,
): RoleField {
  const widths = WIDTHS.filter(
    (width) => width >= options.preferredDaysPerColumn,
  );
  let field = layout(roles, options, widths[0] ?? 14);
  for (const width of widths.slice(1)) {
    if (field.rows <= MAX_ROWS) {
      break;
    }
    field = layout(roles, options, width);
  }
  return field;
}

/** Marks whose column lies in `[from, to]`. */
export function marksInBand(
  field: RoleField,
  band: { readonly from: number; readonly to: number },
): FieldMark[] {
  return field.marks.filter(
    (mark) => mark.column >= band.from && mark.column <= band.to,
  );
}

/** The age as a row shows it: "Today", "12 days", "91+ days" when only a floor. */
export function ageWords(role: OpenRole): string | null {
  if (role.days === null) {
    return null;
  }
  const plus = role.floor ? "+" : "";
  if (role.days < 1 && !role.floor) {
    return "Today";
  }
  return `${role.days}${plus} ${role.days === 1 && !role.floor ? "day" : "days"}`;
}

/** The age as the sheet states it: "Up 12 days", "Up since before Aug 10". */
export function daysUpLabel(
  role: OpenRole,
  historyStart: string | null,
): string | null {
  if (role.days === null) {
    return null;
  }
  if (role.floor) {
    return historyStart
      ? `Up since before ${shortDay(historyStart)}`
      : `Up ${role.days}+ days`;
  }
  if (role.days < 1) {
    return "Up today";
  }
  return role.days === 1 ? "Up 1 day" : `Up ${role.days} days`;
}
