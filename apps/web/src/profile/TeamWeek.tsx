"use client";

import { useState } from "react";

import styles from "./Instrument.module.css";
import { projectPath } from "./paths";
import own from "./TeamScreen.module.css";
import { teamWeek, WEEK_SHOWN } from "./teamWeekModel";
import { useProfile } from "./useProfile";

import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { cn } from "@/lib/utils";

/**
 * This week on the team's projects: every day something was sent, opened,
 * asked or answered, newest first. Only what the records say; a quiet week
 * says so and points to the next real move.
 */
export function TeamWeek() {
  const profile = useProfile();
  const [all, setAll] = useState(false);
  if (profile.status !== "ready") {
    return null;
  }
  const entries = teamWeek(profile.model.rows);
  const shown = all ? entries : entries.slice(0, WEEK_SHOWN);
  return (
    <section
      className={cn(styles["teamGroup"], own["week"])}
      aria-labelledby="team-week"
    >
      <h2 id="team-week" className={styles["groupLabel"]}>
        This week
      </h2>
      {entries.length === 0 ? (
        <p className={own["quietWeek"]}>
          Nothing was sent, opened or asked on the team’s projects this week.{" "}
          <Link href="/app">Send one to someone</Link>
        </p>
      ) : (
        <ol className={own["weekList"]}>
          {shown.map((entry) => (
            <li key={entry.key}>
              <span
                className={own["weekDay"]}
                data-today={entry.today ? "" : undefined}
              >
                {entry.day}
              </span>
              <span className={own["weekWhat"]}>
                <b>{entry.what}</b>
                <Link href={projectPath({ id: entry.projectId })}>
                  {entry.project}
                </Link>
              </span>
              <span className={own["weekWho"]}>
                {entry.people.map((person) => (
                  <Face key={person.name} person={person} size={22} />
                ))}
                <span>
                  {[
                    entry.people.map((person) => person.name).join(", "),
                    entry.when,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </li>
          ))}
          {!all && entries.length > WEEK_SHOWN ? (
            <li>
              <Button
                variant="move-quiet"
                size="sm"
                onClick={() => setAll(true)}
              >
                {entries.length - WEEK_SHOWN} more this week
              </Button>
            </li>
          ) : null}
        </ol>
      )}
    </section>
  );
}
