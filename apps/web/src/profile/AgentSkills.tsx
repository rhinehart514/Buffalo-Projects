"use client";

import { useState } from "react";

import { handoffWords, runWords } from "./agentSkillsModel";
import { EmptyLine } from "./EmptyLine";
import styles from "./Instrument.module.css";
import { person } from "./modelShared";

import type { TeamAgentSkill } from "@/agentSkills/contracts";
import { useTeamAgentSkills } from "@/agentSkills/useTeamAgentSkills";
import { Face } from "@/components/ui/Face";

/** The runs as one line: oldest at the left, the latest at the right. */
export function trendPath(
  values: readonly number[],
  width: number,
  height: number,
): string {
  if (values.length < 2) {
    return "";
  }
  const low = Math.min(...values);
  const span = Math.max(...values) - low || 1;
  const step = width / (values.length - 1);
  return values
    .map((value, index) => {
      const x = Math.round(index * step * 10) / 10;
      const y =
        Math.round((height - 2 - ((value - low) / span) * (height - 4)) * 10) /
        10;
      return `${index === 0 ? "M" : "L"}${x} ${y}`;
    })
    .join(" ");
}

/** What a person types to put their agents' skills here. */

const FACES_SHOWN = 3;
/** Rows before "Show all": the ones that fill a column come first. */
const SHOWN = 8;
const TREND_W = 64;
const TREND_H = 16;

/**
 * What the team's agents can do: one row per skill, who has it, which result
 * column it fills, and how its last run went. Read from what the people on the
 * team synced and from the results already posted; nothing here is typed in.
 */
export function AgentSkillsSection({ teamId }: { teamId: string }) {
  const read = useTeamAgentSkills(teamId);
  const [all, setAll] = useState(false);
  if (read.status !== "ready") {
    // A failed read leaves the rest of the page as it is.
    return null;
  }
  const { skills } = read;
  if (skills.length === 0) {
    // A team with none synced sees no empty section; how to add them is in
    // Settings, under Connections.
    return null;
  }
  return (
    <section className={styles["teamGroup"]} aria-labelledby="team-skills">
      <h2 id="team-skills" className={styles["groupLabel"]}>
        Agent skills <span className={styles["mono"]}>{skills.length}</span>
      </h2>
      {(all ? skills : skills.slice(0, SHOWN)).map((skill) => (
        <SkillRow key={skill.name} skill={skill} />
      ))}
      {!all && skills.length > SHOWN ? (
        <EmptyLine
          text={`${skills.length - SHOWN} more`}
          action="Show all"
          onAct={() => setAll(true)}
        />
      ) : null}
    </section>
  );
}

function SkillRow({ skill }: { skill: TeamAgentSkill }) {
  // Said once per render: a row's age is not a clock.
  const words = runWords(skill, Date.now());
  const ok = handoffWords(skill.handoffs);
  const path = trendPath(skill.trend, TREND_W, TREND_H);
  const shown = skill.people.slice(0, FACES_SHOWN);
  const more = skill.people.length - shown.length;
  return (
    <div className={styles["skillRow"]}>
      <span className={styles["teamName"]}>{skill.name}</span>
      <span className={styles["teamWork"]} title={skill.description}>
        {skill.description || "No description"}
      </span>
      <span
        className={styles["faces"]}
        data-stack="true"
        role="img"
        aria-label={skill.people.map((item) => item.name).join(", ")}
      >
        {shown.map((item) => (
          <Face
            key={item.uid}
            person={person(item.name, item.login ?? undefined)}
            size={22}
          />
        ))}
        {more > 0 ? <span className={styles["mono"]}>+{more}</span> : null}
      </span>
      <span className={styles["mono"]}>
        {skill.column ? `fills ${skill.column.label}` : ""}
      </span>
      <span className={styles["skillRun"]} title={ok || undefined}>
        {words ? (
          <>
            <span className={styles["word"]} data-tone={words.tone}>
              {words.how}
            </span>
            <span className={styles["mono"]}>· {words.when}</span>
            {path ? (
              <svg
                className={styles["resultTrend"]}
                viewBox={`0 0 ${TREND_W} ${TREND_H}`}
                preserveAspectRatio="none"
                aria-hidden
              >
                <path d={path} />
              </svg>
            ) : null}
          </>
        ) : (
          <span className={styles["mono"]}>Not run yet</span>
        )}
      </span>
    </div>
  );
}
