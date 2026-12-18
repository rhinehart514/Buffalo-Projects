import Image from "next/image";

import styles from "./EarlyBuilderPass.module.css";
import { SEASON_JOIN_PATH, weeklyDoors } from "./season";

import { seasonFonts } from "@/fonts/season";
import { Armchair, KeyRound, Lock, Signature, Ticket } from "@/icons";
import { cn } from "@/lib/utils";

const PERKS = [
  {
    icon: KeyRound,
    title: "Early rollouts",
    says: "New capabilities switch on for you before each weekly release reaches everyone.",
  },
  {
    icon: Armchair,
    title: "A seat at Tuesday nights",
    says: "Held for you when the room fills.",
  },
  {
    icon: Signature,
    title: "Your name on what you test",
    says: "Releases you tried early credit you on this page.",
  },
] as const;

const WEEK_TONES = [
  "open",
  "gold",
  "red",
  "blue",
  "green",
  "red",
  "blue",
] as const;

/** Confetti over the header: [left %, top px, kind, tone]. Fixed, so it renders the same every time. */
const CONFETTI: readonly (readonly [
  number,
  number,
  "star" | "dot" | "bar",
  string,
])[] = [
  [2, 140, "star", "red"],
  [7.6, 48, "dot", "blue"],
  [8.4, 133, "star", "blue"],
  [20.8, 30, "star", "paper"],
  [23, 152, "star", "paper"],
  [24.5, 160, "star", "red"],
  [22.8, 125, "bar", "blue"],
  [27, 4, "star", "red"],
  [33.8, 16, "dot", "green"],
  [35.5, 20, "dot", "blue"],
  [36.5, 10, "dot", "green"],
  [35, 52, "star", "green"],
  [39, 78, "star", "blue"],
  [46.8, 2, "star", "blue"],
  [49, 18, "star", "green"],
  [58.8, 32, "dot", "green"],
  [62.3, 47, "star", "paper"],
  [67.6, 47, "star", "red"],
  [73, 45, "star", "gold"],
  [78.5, 23, "star", "paper"],
  [81.8, 29, "dot", "gold"],
  [82.3, 54, "star", "paper"],
  [82, 72, "bar", "red"],
  [78.8, 105, "star", "blue"],
  [80.8, 118, "bar", "green"],
  [76, 115, "bar", "gold"],
  [75.5, 98, "bar", "gold"],
  [83, 136, "bar", "gold"],
  [90.5, 80, "dot", "paper"],
  [85.4, 10, "bar", "green"],
  [99, 157, "bar", "gold"],
  [66, 72, "dot", "paper"],
];

/**
 * 5 · Behind the last door (from Jan 5): the early builder pass and the
 * weekly doors from here. The person, number and perks are sample content.
 */
export function EarlyBuilderPass({ today }: { today: string }) {
  const weeks = weeklyDoors(today);
  return (
    <div className={cn(styles["reveal"], seasonFonts)}>
      <div className={styles["confetti"]} aria-hidden="true">
        {CONFETTI.map(([left, top, kind, tone], index) => (
          <i
            key={index}
            data-kind={kind}
            data-tone={tone}
            style={{ left: `${left}%`, top }}
          />
        ))}
      </div>
      <header className={styles["header"]}>
        <p className={styles["script"]}>Behind the last door,</p>
        <h2 className={styles["title"]}>you&rsquo;re an early builder</h2>
        <p className={styles["sub"]}>
          Tuesday nights are back, and releases keep coming every week. Early
          builders get each one first.
        </p>
      </header>
      <div className={styles["body"]}>
        <div className={styles["pass"]}>
          <span className={styles["perforation"]} aria-hidden="true" />
          <div className={styles["passMain"]}>
            <p className={styles["kicker"]}>Early builder</p>
            <p className={styles["number"]}>No. 0042</p>
            <p className={styles["name"]}>Dana Okafor</p>
            <dl className={styles["meta"]}>
              <div>
                <dt>Joined</dt>
                <dd>Dec 16</dd>
              </div>
              <div>
                <dt>Doors opened</dt>
                <dd>12 of 19</dd>
              </div>
              <div>
                <dt>Rollouts</dt>
                <dd>First in line</dd>
              </div>
            </dl>
            <p className={styles["footer"]}>
              Buffalo Projects · issued Jan 5, 2027
            </p>
          </div>
          <div className={styles["stub"]}>
            <span className={styles["burst"]} aria-hidden="true">
              <Image
                src="/releases/season/door-rocket.svg"
                alt=""
                width={40}
                height={41}
                unoptimized
              />
            </span>
            <p className={styles["admit"]}>Admit one</p>
            <p className={styles["stubLine"]}>Tuesday nights, from Jan 5</p>
          </div>
        </div>
        <section className={styles["perks"]} aria-labelledby="season-perks">
          <div className={styles["perksHead"]}>
            <h3 id="season-perks">What the pass gets you</h3>
            <span className={styles["badge"]}>Sample perks</span>
          </div>
          <ul>
            {PERKS.map(({ icon: Icon, title, says }) => (
              <li key={title}>
                <span className={styles["perkIcon"]}>
                  <Icon size={17} aria-hidden />
                </span>
                <span>
                  <strong>{title}</strong>
                  {says}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section className={styles["weeks"]} aria-labelledby="season-weeks">
        <div className={styles["weeksHead"]}>
          <h3 id="season-weeks">Every week from here</h3>
          <p>
            <KeyRound size={15} aria-hidden />
            Your key opens each door before everyone else&rsquo;s
          </p>
        </div>
        <ol>
          {weeks.map((week, index) => (
            <li
              key={week.date}
              className={styles["week"]}
              data-tone={WEEK_TONES[index]}
              data-state={week.state}
              data-fade={index > 2 ? index - 2 : undefined}
            >
              <span className={styles["weekDate"]}>{week.label}</span>
              {week.state === "opened" ? (
                <Image
                  className={styles["weekRocket"]}
                  src="/releases/season/door-rocket.svg"
                  alt=""
                  width={34}
                  height={35}
                  unoptimized
                />
              ) : null}
              <span className={styles["weekBottom"]}>
                {week.state === "opened"
                  ? "Opened"
                  : week.state === "first"
                    ? "Opens for you first"
                    : "Sealed"}
                {week.state === "first" ? (
                  <KeyRound size={16} aria-hidden />
                ) : null}
                {week.state === "sealed" ? (
                  <Lock size={16} aria-hidden />
                ) : null}
              </span>
            </li>
          ))}
        </ol>
      </section>
      <div className={styles["actions"]}>
        <a className={styles["keep"]} href={SEASON_JOIN_PATH}>
          <Ticket size={17} aria-hidden />
          Keep my pass
        </a>
        <a className={styles["ask"]} href="/developers#mcp">
          <Image
            src="/releases/season/door-rocket.svg"
            alt=""
            width={18}
            height={18}
            unoptimized
          />
          Ask your agent: what&rsquo;s rolling out to me?
        </a>
      </div>
    </div>
  );
}
