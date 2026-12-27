import type { Plan } from "./contracts";

import { buildCalendar, icsAllDay, icsStamp, icsText } from "@/time/calendar";

/**
 * The days on a plan worth being told about, for someone's own calendar: the
 * day an office's time is up, the last day to start, and when a market's
 * applications open or close. Only days a source or the person stated.
 */
export function planDays(
  plan: Plan,
  today: string,
): { day: string; what: string; key: string }[] {
  const steps = plan.ways.flatMap((way) => way.steps);
  const days = [
    ...steps.flatMap(
      ({ key, title, organization, state, allowUntil, maybe, sendBy }) =>
        state === "waiting" && allowUntil
          ? [
              {
                key,
                day: allowUntil,
                what: `${title}: ask ${organization} where it stands`,
              },
            ]
          : state === "todo" && sendBy && !maybe
            ? [{ key, day: sendBy, what: `Last day to start: ${title}` }]
            : [],
    ),
    ...plan.places.flatMap(({ opening: { key, title, opensOn, closesOn } }) => [
      ...(opensOn
        ? [{ key, day: opensOn, what: `${title} opens for sellers` }]
        : []),
      ...(closesOn
        ? [{ key, day: closesOn, what: `Last day to apply: ${title}` }]
        : []),
    ]),
  ].filter(({ day }) => day >= today);
  // A step on two ways is one thing to do.
  return [
    ...new Map(days.map((each) => [`${each.key} ${each.what}`, each])).values(),
  ].sort((a, b) => a.day.localeCompare(b.day));
}

export const planCalendar = (plan: Plan, today: string, now: Date): string =>
  buildCalendar({
    product: "First sale",
    events: planDays(plan, today).map(({ day, what, key }) => [
      `UID:${key.replace(":", "-")}-${day}@buffaloprojects.com`,
      `DTSTAMP:${icsStamp(now)}`,
      ...icsAllDay(day),
      `SUMMARY:${icsText(what)}`,
    ]),
  });
