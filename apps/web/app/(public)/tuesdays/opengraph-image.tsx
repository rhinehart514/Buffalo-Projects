import { upcomingTuesdays, WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import {
  SHARE_CARD_SIZE,
  SHARE_CARD_TYPE,
  shareCardImage,
} from "@/lib/shareCard";
import { todayIso } from "@/time/buffaloDate";

export const runtime = "nodejs";
export const revalidate = 3600;
export const alt = "Tuesday nights for Buffalo builders";
export const size = SHARE_CARD_SIZE;
export const contentType = SHARE_CARD_TYPE;

function dayLabel(date: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

/**
 * Tuesday nights as their link preview: the next night that's on, so a
 * "you going?" text answers itself, and any skipped week before it.
 */
export default function TuesdaysCard() {
  const today = todayIso();
  const weeks = upcomingTuesdays(today, 1);
  const next = weeks.find((week) => !week.holiday);
  const skipped = weeks.filter((week) => week.holiday);
  return shareCardImage({
    kind: "Tuesday nights",
    title: "Builders and Buffalo business people, every Tuesday",
    subtitle: next
      ? `${next.date === today ? "Tonight" : `Next: ${dayLabel(next.date)}`}, ${WEEKLY_COHORT_NIGHT.hours}`
      : `${WEEKLY_COHORT_NIGHT.day}s, ${WEEKLY_COHORT_NIGHT.hours}`,
    facts: [WEEKLY_COHORT_NIGHT.place, WEEKLY_COHORT_NIGHT.cost, "Just come"],
    footer: skipped.length
      ? skipped
          .map((week) => `No night ${dayLabel(week.date)} (${week.holiday})`)
          .join(" · ")
      : "Buffalo, NY",
    cacheSeconds: revalidate,
  });
}
