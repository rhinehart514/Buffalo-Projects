import moog from "./moog.json";

import type { OpenRole, OpenRolesRead } from "@/organizations/openRolesRead";
import { roleTitleKey } from "@/organizations/roles";

/**
 * Moog's open roles as `OpenRolesRead`, from a frozen Nov 10, 2026 export of
 * the job history. A fixture for the Organization page's field; nothing here
 * is read live.
 */

interface FrozenRole {
  readonly id: string;
  readonly title: string;
  readonly days: number;
  readonly floor: boolean;
  readonly cameBack: number;
  readonly payMin: number | null;
  readonly payMax: number | null;
  readonly payPeriod: string | null;
}

function payWords(role: FrozenRole): string | null {
  if (role.payMin === null) {
    return null;
  }
  const hourly = role.payPeriod === "hour";
  const money = (value: number) =>
    hourly ? `$${value}` : `$${value.toLocaleString("en-US")}`;
  const range =
    role.payMax !== null && role.payMax !== role.payMin
      ? `${money(role.payMin)}–${money(role.payMax)}`
      : money(role.payMin);
  return `${range} per ${hourly ? "hour" : "year"}`;
}

const roles = (moog.roles as FrozenRole[]).map(
  (role, index): OpenRole => ({
    id: role.id,
    key: roleTitleKey(role.title),
    title: role.title,
    href: `/jobs/moog-${index}`,
    jobId: `moog-${index}`,
    place: "East Aurora, NY",
    days: Math.max(0, Math.floor(role.days)),
    floor: role.floor,
    returns: role.cameBack,
    pay: payWords(role),
    postedAt: null,
    applyHref: "#apply",
    said: null,
  }),
);

export const moogRead: OpenRolesRead = {
  organizationName: "Moog",
  organizationSlug: "moog",
  asOf: moog.asOf,
  historyStart: moog.historyStart,
  closedMedian: { days: moog.closedMedianDays, postings: moog.closedCount },
  unreadDays: [],
  roles,
};

/** The same roles with an employer answer on one title, as after a published reply. */
export const moogAnswered: OpenRolesRead = {
  ...moogRead,
  roles: roles.map((role, index) =>
    index === 40 ? { ...role, said: "Moog said Nov 10: still hiring." } : role,
  ),
};

/** The same, with some days no read ran on, so the field marks them. */
export const moogWithGaps: OpenRolesRead = {
  ...moogRead,
  unreadDays: [3, 4, 17, 18, 19, 40, 41, 63],
};

/** An organization whose history we do not hold: the roles, without ages. */
export const moogUndated: OpenRolesRead = {
  ...moogRead,
  asOf: null,
  historyStart: null,
  closedMedian: null,
  roles: roles.slice(0, 12).map((role) => ({
    ...role,
    days: null,
    floor: false,
    returns: 0,
    pay: null,
    applyHref: null,
  })),
};
