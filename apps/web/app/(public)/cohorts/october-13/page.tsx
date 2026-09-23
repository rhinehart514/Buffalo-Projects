import type { Metadata } from "next";
import { Libre_Franklin } from "next/font/google";
import Link from "next/link";
import type { CSSProperties } from "react";

import { Board } from "./Board";
import { flapDate, monthDay, nightTime } from "./night";
import styles from "./October13.module.css";
import { October13Motion } from "./October13Motion";
import { ESSAY } from "./why/essay";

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

const { hours, place, address, day } = WEEKLY_COHORT_NIGHT;

/** Lines that rise in one after another. */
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

/** Small static split-flap tiles; decorative, so the date is read elsewhere. */
function MiniFlaps({ text }: { text: string }) {
  return (
    <span className={styles["miniFlaps"]} aria-hidden="true">
      {[...text].map((char, index) => (
        <span
          // Positions are fixed for a given string, so the index is stable.
          key={`${index}${char}`}
          className={styles["flap"]}
        >
          <span className={styles["char"]}>{char.trim() ? char : " "}</span>
        </span>
      ))}
    </span>
  );
}

function JoinAction() {
  return (
    <ButtonLink size="lg" render={<Link href={WEEKLY_COHORT_NIGHT.joinPath} />}>
      Join the cohort <span aria-hidden="true">→</span>
    </ButtonLink>
  );
}

export default function October13Page() {
  const tuesdays = upcomingTuesdays(buffaloToday(), NIGHTS_SHOWN);
  const next = tuesdays.find(({ holiday }) => !holiday);

  return (
    <article
      id="october-13"
      className={`${styles["page"]} ${franklin.variable}`}
    >
      <October13Motion rootId="october-13" />

      <header className={styles["hero"]}>
        <div className={styles["frame"]}>
          {next && <Board date={next.date} />}
          <div className={styles["headlineRow"]}>
            <h1 className={styles["headline"]}>
              <Lines lines={["Every Tuesday,", "come build."]} />
            </h1>
            <div className={styles["leadColumn"]}>
              <p className={styles["lead"]}>
                {hours} at {place}. Free. Three hours with startup people and
                business leaders. Come any week and start wherever you are.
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

      <section className={styles["section"]} aria-labelledby="schedule-heading">
        <div className={styles["frame"]}>
          <h2
            id="schedule-heading"
            className={styles["sectionTitle"]}
            data-reveal="self"
          >
            Upcoming Tuesdays
          </h2>
          <table className={styles["table"]}>
            <caption className="sr-only">Upcoming Tuesdays</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Time</th>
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
                        <span className="sr-only">{monthDay(date)}</span>
                        <MiniFlaps text={flapDate(date)} />
                      </time>
                    </th>
                    <td>{holiday ? "—" : hours}</td>
                    <td>
                      {isNext ? (
                        <a className={styles["pill"]} href="#learn-more">
                          Up next · Learn more <span aria-hidden="true">→</span>
                        </a>
                      ) : holiday ? (
                        `No night · ${holiday}`
                      ) : (
                        "Open"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section
        id="learn-more"
        className={styles["section"]}
        aria-labelledby="learn-heading"
      >
        <div
          className={`${styles["frame"]} ${styles["learn"]}`}
          data-reveal="group"
        >
          <div style={stagger(0)}>
            <p className={styles["label"]}>Learn more</p>
            <h2 id="learn-heading" className={styles["sectionTitle"]}>
              {ESSAY.title}
            </h2>
          </div>
          <div className={styles["prose"]} style={stagger(1)}>
            <p className={styles["excerpt"]}>“{ESSAY.pullQuote}”</p>
            <p>{ESSAY.dek}</p>
            <p>
              <Link className={styles["textLink"]} href={ESSAY.path}>
                Read the essay <span aria-hidden="true">→</span>
              </Link>
            </p>
          </div>
        </div>
      </section>

      <section className={styles["close"]} aria-labelledby="see-you">
        <div className={styles["frame"]} data-reveal="group">
          <h2 id="see-you" className={styles["signOff"]} style={stagger(0)}>
            See you {day}.
          </h2>
          <div className={styles["closeFoot"]} style={stagger(1)}>
            <p className={styles["address"]}>
              {address}.{" "}
              <Link className={styles["textLink"]} href="/spaces/469-franklin">
                About 469 Franklin
              </Link>
            </p>
            <JoinAction />
          </div>
        </div>
      </section>
    </article>
  );
}
