import type { Metadata } from "next";
import { Libre_Franklin } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";

import { CountdownFlaps } from "./CountdownFlaps";
import styles from "./October13.module.css";
import { October13Motion } from "./October13Motion";

import { ButtonLink } from "@/components/ui/Button";
import {
  WEEKLY_COHORT_NIGHT,
  buffaloToday,
  upcomingTuesdays,
} from "@/incubator/weeklyNight";

// Display face for this page only; the rest of the site stays on Inter.
const franklin = Libre_Franklin({
  subsets: ["latin"],
  variable: "--font-franklin",
  display: "swap",
});

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Cohorts start October 13 | Buffalo Projects";
const DESCRIPTION =
  "Every Tuesday, 6–9 pm at 469 Franklin. Come any week, start wherever you are. Free.";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}${WEEKLY_COHORT_NIGHT.path}` },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}${WEEKLY_COHORT_NIGHT.path}`,
    siteName: "Buffalo Projects",
    images: [{ url: `${SITE_URL}/og-image.png`, width: 1200, height: 630 }],
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [`${SITE_URL}/og-image.png`],
  },
};

const NIGHTS_SHOWN = 8;

const HOUR_WORDS = [
  "twelve",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
] as const;

function parseTime(time: string) {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return { hours, minutes };
}

function clockTime(time: string) {
  const { hours, minutes } = parseTime(time);
  const suffix = hours >= 12 ? "pm" : "am";
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

const hourWord = (time: string) => HOUR_WORDS[parseTime(time).hours % 12];

function formatDate(date: string, options: Intl.DateTimeFormatOptions) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    ...options,
    timeZone: "UTC",
  });
}

const monthDay = (date: string) =>
  formatDate(date, { month: "short", day: "numeric" });

const longDate = (date: string) =>
  formatDate(date, { weekday: "long", month: "long", day: "numeric" });

const nightTime = (date: string) => `${date}T${WEEKLY_COHORT_NIGHT.startTime}`;

/** Epoch ms for a wall-clock time on `date` in Buffalo, DST included. */
function buffaloEpoch(date: string, time: string) {
  const asUtc = Date.parse(`${date}T${time}:00Z`);
  const zone = new Intl.DateTimeFormat("en-US", {
    timeZone: WEEKLY_COHORT_NIGHT.timeZone,
    timeZoneName: "shortOffset",
  })
    .formatToParts(asUtc)
    .find(({ type }) => type === "timeZoneName")?.value;
  const [, hours = "0", minutes = "0"] =
    /GMT([+-]\d+)(?::(\d+))?/.exec(zone ?? "") ?? [];
  const offset =
    Number(hours) * 60 + Math.sign(Number(hours)) * Number(minutes);
  return asUtc - offset * 60_000;
}

/** "13 OCT" — the two-digit day and month the flap rows use. */
const flapDate = (date: string) =>
  `${formatDate(date, { day: "2-digit" })} ${formatDate(date, { month: "short" })}`.toUpperCase();

const { startTime, endTime, place, cost, day } = WEEKLY_COHORT_NIGHT;
const [PLACE_NUMBER = place, ...PLACE_STREET] = place.split(" ");

/**
 * Split-flap characters. Tiles are decorative; `spoken` carries the reading
 * for assistive tech. Each tile flips in on load, staggered by `--flap`.
 */
function Flaps({
  text,
  spoken,
  accent,
  offset = 0,
  className,
}: {
  text: string;
  spoken: string;
  accent?: (index: number) => boolean;
  offset?: number;
  className?: string;
}) {
  return (
    <>
      <span className="sr-only">{spoken}</span>
      <span
        className={`${styles["flaps"]} ${className ?? ""}`}
        aria-hidden="true"
      >
        {[...text].map((char, index) => (
          <span
            // Positions are fixed for a given string, so the index is stable.
            key={`${index}${char}`}
            className={styles["flap"]}
            data-accent={accent?.(index) ? true : undefined}
            style={{ "--flap": offset + index } as CSSProperties}
          >
            <span className={styles["char"]}>{char.trim() ? char : " "}</span>
          </span>
        ))}
      </span>
    </>
  );
}

/** Headline lines, each its own element so the rise can stagger by line. */
function Lines({ lines }: { lines: readonly string[] }) {
  return lines.map((line, index) => (
    <span
      key={line}
      className={styles["line"]}
      style={{ "--line": index } as CSSProperties}
    >
      {line}{" "}
    </span>
  ));
}

const stagger = (index: number) => ({ "--i": index }) as CSSProperties;

function JoinAction() {
  return (
    <ButtonLink size="lg" render={<Link href={WEEKLY_COHORT_NIGHT.joinPath} />}>
      Join the cohort <span aria-hidden="true">→</span>
    </ButtonLink>
  );
}

function Board({ date, tonight }: { date: string; tonight: boolean }) {
  const weekday = formatDate(date, { weekday: "short" });
  const dayOfMonth = formatDate(date, { day: "numeric" });
  const month = formatDate(date, { month: "short" });
  const bigText = `${weekday} ${dayOfMonth} ${month}`.toUpperCase();
  const status = tonight ? "Tonight" : "Open";
  const details = [
    { term: "Starts", text: startTime, spoken: clockTime(startTime) },
    { term: "Ends", text: endTime, spoken: clockTime(endTime) },
    { term: `${PLACE_STREET.join(" ")} St`, text: PLACE_NUMBER, spoken: place },
    { term: "Cost", text: cost.toUpperCase(), spoken: cost },
  ];

  return (
    <section className={styles["board"]} aria-label="The next night">
      <div className={styles["boardHead"]}>
        <p className={styles["label"]}>Next night</p>
        <p className={styles["label"]}>Every {day} — come build</p>
        <p className={`${styles["label"]} ${styles["open"]}`}>Open to all</p>
      </div>
      <p className={styles["bigFlaps"]}>
        <time dateTime={nightTime(date)}>
          <span className="sr-only">{longDate(date)}</span>
          <CountdownFlaps
            date={bigText}
            startsAt={buffaloEpoch(date, startTime)}
            endsAt={buffaloEpoch(date, endTime)}
          />
        </time>
      </p>
      <dl className={styles["boardDetails"]}>
        {details.map(({ term, text, spoken }, index) => (
          <div key={term}>
            <dt className={styles["label"]}>{term}</dt>
            <dd>
              <Flaps text={text} spoken={spoken} offset={10 + index * 3} />
            </dd>
          </div>
        ))}
        <div>
          <dt className={styles["label"]}>Status</dt>
          <dd>
            <Flaps
              text={status.toUpperCase()}
              spoken={status}
              accent={() => true}
              offset={22}
            />
          </dd>
        </div>
      </dl>
    </section>
  );
}

const MINUTE_TICKS = Array.from({ length: 60 }, (_, index) => index);

/**
 * Station clock reading the start time: bar indices, bold hands, and a blue
 * seconds hand with a round tip. The hands wind forward as the room scrolls in.
 */
function StationClock() {
  const { hours, minutes } = parseTime(startTime);
  const minuteAngle = minutes * 6;
  const hourAngle = (hours % 12) * 30 + minutes / 2;
  return (
    <svg className={styles["clock"]} viewBox="0 0 300 300" aria-hidden="true">
      <circle className={styles["clockFace"]} cx="150" cy="150" r="149.5" />
      {MINUTE_TICKS.map((tick) => (
        <line
          key={tick}
          className={styles["tick"]}
          data-hour={tick % 5 === 0 ? true : undefined}
          x1="150"
          y1="14"
          x2="150"
          y2={tick % 5 === 0 ? 50 : 26}
          transform={`rotate(${tick * 6} 150 150)`}
        />
      ))}
      <g
        className={styles["hand"]}
        data-hand="hour"
        style={{ "--angle": `${hourAngle}deg` } as CSSProperties}
      >
        <line x1="150" y1="184" x2="150" y2="58" />
      </g>
      <g
        className={styles["hand"]}
        data-hand="minute"
        style={{ "--angle": `${minuteAngle}deg` } as CSSProperties}
      >
        <line x1="150" y1="184" x2="150" y2="22" />
      </g>
      <g className={styles["hand"]} data-hand="second">
        <line x1="150" y1="194" x2="150" y2="58" />
        <circle cx="150" cy="58" r="13" />
      </g>
      <circle className={styles["pin"]} cx="150" cy="150" r="4" />
    </svg>
  );
}

export default function October13Page() {
  const today = buffaloToday();
  const tuesdays = upcomingTuesdays(today, NIGHTS_SHOWN);
  const next = tuesdays.find(({ holiday }) => !holiday);
  const last = tuesdays.at(-1);
  const isFirstNight = next?.date === WEEKLY_COHORT_NIGHT.firstNight;

  return (
    <article
      id="october-13"
      className={`${styles["page"]} ${franklin.variable}`}
    >
      <October13Motion rootId="october-13" />
      <header className={styles["hero"]}>
        <div className={styles["frame"]}>
          <div className={styles["boardLabel"]}>
            <p className={styles["boardTitle"]}>
              Cohort nights{" "}
              <span className={styles["muted"]}>
                every {day}, at {place}
              </span>
            </p>
            <p className={styles["meta"]}>Buffalo Projects · Buffalo, NY</p>
          </div>

          {next && <Board date={next.date} tonight={next.date === today} />}

          <div className={styles["headlineRow"]}>
            <h1 className={styles["headline"]}>
              <Lines lines={["Every Tuesday,", "come build."]} />
            </h1>
            <div className={styles["leadColumn"]}>
              <p className={styles["lead"]}>
                {WEEKLY_COHORT_NIGHT.hours} at {place}. Free. Three hours with
                startup people and business leaders. No ticket needed. Come any
                week and start wherever you are.
              </p>
              <div className={styles["actions"]}>
                <JoinAction />
                <ButtonLink
                  size="lg"
                  variant="outline"
                  href={WEEKLY_COHORT_NIGHT.calendarPath}
                >
                  Add to calendar
                </ButtonLink>
              </div>
            </div>
          </div>
        </div>
      </header>

      <section
        className={styles["timetable"]}
        aria-labelledby="schedule-heading"
      >
        <div className={styles["frame"]}>
          <div className={styles["timetableHead"]} data-reveal="self">
            <div className={styles["titleStack"]}>
              <p className={styles["meta"]}>(02) Schedule · Every {day}</p>
              <h2 id="schedule-heading" className={styles["sectionTitle"]}>
                All Tuesdays{" "}
                {last && (
                  <span className={styles["muted"]}>
                    through {formatDate(last.date, { month: "long" })}
                  </span>
                )}
              </h2>
            </div>
            <a
              className={styles["underlineLink"]}
              href={WEEKLY_COHORT_NIGHT.calendarPath}
            >
              Subscribe to the calendar <span aria-hidden="true">↗</span>
            </a>
          </div>

          <table className={styles["table"]}>
            <caption className="sr-only">Upcoming Tuesdays</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Starts</th>
                <th scope="col">What</th>
                <th scope="col">Where</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody data-reveal="group">
              {tuesdays.map(({ date, holiday }, index) => {
                const isNext = date === next?.date;
                return (
                  <tr
                    key={date}
                    style={stagger(index)}
                    data-next={isNext ? true : undefined}
                    data-off={holiday ? true : undefined}
                  >
                    <th scope="row">
                      <time dateTime={nightTime(date)}>
                        <Flaps
                          className={styles["miniFlaps"]}
                          text={flapDate(date)}
                          spoken={monthDay(date)}
                        />
                      </time>
                      <span className={styles["weekday"]} aria-hidden="true">
                        Tue
                      </span>
                    </th>
                    <td className={styles["startCell"]}>{startTime}</td>
                    <td>
                      {holiday ? (
                        <span className={styles["offNote"]}>
                          No night — {holiday} week
                        </span>
                      ) : (
                        <>
                          Come build{" "}
                          <span className={styles["muted"]}>
                            until {endTime}
                            {isNext && isFirstNight
                              ? " — first night of the season"
                              : ""}
                          </span>
                        </>
                      )}
                    </td>
                    <td>{holiday ? "—" : place}</td>
                    <td>
                      {isNext ? (
                        <span className={styles["pill"]}>Up next</span>
                      ) : (
                        <span className={styles["meta"]}>
                          {holiday ? "No night" : "Open"}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles["room"]} aria-labelledby="room-heading">
        <div className={`${styles["frame"]} ${styles["roomGrid"]}`}>
          <figure className={styles["photo"]} data-reveal="self">
            <Image
              src="/places/469-franklin/building.webp"
              alt="Illustration of the building at 469 Franklin"
              width={1672}
              height={941}
              sizes="(max-width: 768px) 100vw, 60vw"
            />
          </figure>
          <div className={styles["roomColumn"]} data-reveal="group">
            <p className={styles["meta"]} style={stagger(0)}>
              (03) The room
            </p>
            <div className={styles["clockWrap"]} style={stagger(1)}>
              <StationClock />
            </div>
            <div className={styles["roomCopy"]} style={stagger(2)}>
              <h2 id="room-heading" className={styles["roomTitle"]}>
                Doors at {hourWord(startTime)}.{" "}
                <span className={styles["muted"]}>
                  Last call at {hourWord(endTime)}.
                </span>
              </h2>
              <p className={styles["body"]}>
                Same room every week: {WEEKLY_COHORT_NIGHT.address}. Miss one?
                The next is seven days later.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className={styles["close"]} aria-labelledby="see-you">
        <div className={styles["frame"]}>
          <p className={styles["meta"]} data-reveal="self">
            (04) Your seat — no reservation needed
          </p>
          <div className={styles["ticket"]} data-reveal="self">
            <div className={styles["ticketMain"]}>
              <div className={styles["ticketTop"]}>
                <p className={styles["meta"]}>
                  Buffalo Projects cohort · Every {day}
                </p>
                {next && (
                  <p className={styles["meta"]}>
                    No. {next.date.replaceAll("-", "—")}
                  </p>
                )}
              </div>
              <h2 id="see-you" className={styles["signOff"]}>
                <Lines lines={["See you", "Tuesday."]} />
              </h2>
              <dl className={styles["fields"]}>
                {[
                  ...(next
                    ? [
                        {
                          term: "Date",
                          detail: formatDate(next.date, {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                          }),
                        },
                      ]
                    : []),
                  { term: "Starts", detail: startTime },
                  { term: "Ends", detail: endTime },
                  { term: "Where", detail: `${place} St` },
                  { term: "Cost", detail: cost },
                ].map(({ term, detail }) => (
                  <div key={term}>
                    <dt className={styles["meta"]}>{term}</dt>
                    <dd>{detail}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className={styles["perforation"]} aria-hidden="true" />
            <div className={styles["stub"]}>
              <p className={styles["meta"]}>Up next</p>
              {next && (
                <p className={styles["stubFlaps"]}>
                  <Flaps
                    text={formatDate(next.date, { day: "numeric" })}
                    spoken={longDate(next.date)}
                    offset={2}
                  />
                </p>
              )}
              <div className={styles["stubActions"]}>
                <JoinAction />
                <a
                  className={styles["underlineLink"]}
                  href={WEEKLY_COHORT_NIGHT.calendarPath}
                >
                  Add to calendar <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </article>
  );
}
