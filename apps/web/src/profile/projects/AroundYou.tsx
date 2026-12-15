import styles from "./AroundYou.module.css";

import { Link } from "@/components/common/Link";
import { SectionHead } from "@/components/patterns/PageHead";
import { organizerShortName } from "@/funding/display";
import { cn } from "@/lib/utils";
import type { Around, AroundDeadline } from "@/profile/projects/around";

/*
 * What is open in Buffalo around your projects: the next Tuesday night and
 * the funding deadlines closing soonest, each a row on a hairline that links
 * to its own page (DESIGN.md, Sheets and steps 4: rows, not cards). Every row
 * says the same three things in the same places: when, what, then what it
 * gives and who runs it. The same
 * for every builder; nothing here is matched or picked for anyone.
 */

const NIGHT_WORD = {
  ahead: null,
  today: "Tonight",
  open: "Open now",
} as const;

/** "Tuesday, December 15" as the first column says it: "Tue Dec 15". */
function shortDay(day: string): string {
  const [weekday = "", rest = ""] = day.split(", ");
  const [month = "", date = ""] = rest.split(" ");
  return `${weekday.slice(0, 3)} ${month.slice(0, 3)} ${date}`.trim();
}

/**
 * Who runs a program, said once: the organizer without its aside ("Reach
 * East (The Exchange at …)" is "Reach East"), and nothing when the program's
 * name already says it.
 */
function whoRuns({ name, organizer }: AroundDeadline): string | null {
  const short = organizerShortName(organizer);
  return name.includes(short) ? null : short;
}

/** The rows alone: what a step in a sheet holds as its one object. */
export function AroundRows({
  around,
  className,
}: {
  around: Around;
  /** Placement only. */
  className?: string;
}) {
  const { night, deadlines } = around;
  return (
    <ul className={cn(styles["rows"], className)} aria-label="Open in Buffalo">
      <li>
        <Link href={night.href} className={styles["row"]}>
          <span className={styles["figure"]}>
            {NIGHT_WORD[night.phase] ?? shortDay(night.day)}
          </span>
          <span className={styles["name"]}>Tuesday night</span>
          <span className={styles["line"]}>
            Free · {night.hours} at {night.place}, independently operated
          </span>
        </Link>
      </li>
      {deadlines.map((deadline) => (
        <li key={deadline.id}>
          <Link href={deadline.href} className={styles["row"]}>
            <span className={styles["figure"]}>
              {deadline.daysLeft < 1
                ? "Today"
                : `${deadline.daysLeft} ${deadline.daysLeft === 1 ? "day" : "days"}`}
            </span>
            <span className={styles["name"]}>{deadline.name}</span>
            <span className={styles["line"]}>
              {[deadline.amount, whoRuns(deadline)]
                .filter(Boolean)
                .join(" · ") || "Closes on a set date"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * "Coming up in Buffalo", the same heading and rows wherever it shows: home,
 * Projects signed in or out, and the start flow.
 */
export function AroundYou({
  around,
  className,
}: {
  around: Around;
  /** Placement only: the space above it on the page that holds it. */
  className?: string;
}) {
  return (
    <section
      className={cn(styles["around"], className)}
      aria-labelledby="around-title"
    >
      <SectionHead
        id="around-title"
        title="Coming up in Buffalo"
        aside={
          <Link href="/funding" className={styles["all"]}>
            All {around.openPrograms} open programs
          </Link>
        }
      />
      <AroundRows around={around} />
    </section>
  );
}
