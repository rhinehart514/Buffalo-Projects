import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";

import { Board } from "./Board";
import { FAQ } from "./faq";
import styles from "./October13.module.css";
import { October13Motion } from "./October13Motion";
import { ESSAY } from "./why/essay";

import { ButtonLink } from "@/components/ui/Button";
import { isCohortInterestEnabled } from "@/incubator/interestAvailability";
import { flapDate, monthDay, nightTime, nextNight } from "@/incubator/night";
import { OPEN_COHORT_INTEREST } from "@/incubator/openCohort";
import { WEEKLY_COHORT_NIGHT, upcomingTuesdays } from "@/incubator/weeklyNight";
import { serializeJsonLd, webPageJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";
import { cn } from "@/lib/utils";
import { CohortInterestForm } from "@/map/CohortInterestForm";
import { todayIso } from "@/time/buffaloDate";

const SITE_URL = PUBLIC_SITE_URL;
const TITLE = "Tuesday Nights for Buffalo Builders and Founders";
const DESCRIPTION =
  "A free weekly check-in in Buffalo for founders, builders and business leaders. Every Tuesday, 6–9 pm at 469 Franklin. Share what got done and what's next, then get feedback.";

export const revalidate = 3600;

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: TITLE },
  description: DESCRIPTION,
  path: WEEKLY_COHORT_NIGHT.path,
  share: {
    title: TITLE,
    description: DESCRIPTION,
    image: { url: `${SITE_URL}/og-image.png`, width: 1200, height: 630 },
    locale: "en_US",
  },
});

const NIGHTS_SHOWN = 8;
const { hours, place, address, day, cost } = WEEKLY_COHORT_NIGHT;

const FAQ_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "@id": `${SITE_URL}${WEEKLY_COHORT_NIGHT.path}#faq`,
  mainEntity: FAQ.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
};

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

function UpdatesAction() {
  return (
    <ButtonLink size="lg" render={<Link href={WEEKLY_COHORT_NIGHT.joinPath} />}>
      Get updates <span aria-hidden="true">→</span>
    </ButtonLink>
  );
}

export default function October13Page() {
  const today = todayIso();
  const firstTuesday = upcomingTuesdays(today, 1)[0];
  const scheduleStart =
    firstTuesday?.date === today && !firstTuesday.holiday
      ? nextNight().date
      : today;
  const tuesdays = upcomingTuesdays(scheduleStart, NIGHTS_SHOWN);
  const next = tuesdays.find(({ holiday }) => !holiday);
  const intakeEnabled = isCohortInterestEnabled();

  return (
    <article id="october-13" className={styles["page"]}>
      <October13Motion rootId="october-13" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(FAQ_JSON_LD) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            webPageJsonLd({
              url: `${SITE_URL}${WEEKLY_COHORT_NIGHT.path}`,
              name: TITLE,
              description: DESCRIPTION,
            }),
          ),
        }}
      />

      <header className={styles["hero"]}>
        <div className={styles["frame"]}>
          {next && <Board date={next.date} />}
          <div className={styles["headlineRow"]}>
            <h1 className={styles["headline"]}>
              <Lines lines={["Every Tuesday,", "come build."]} />
            </h1>
            <div className={styles["leadColumn"]}>
              <p className={styles["lead"]}>
                {cost}, every {day}, {hours} at {place}. Everyone shares what
                got done and what&apos;s next, then open time for feedback. No
                registration; just come.
              </p>
              <div className={styles["actions"]}>
                <UpdatesAction />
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
        id="faq"
        className={styles["section"]}
        aria-labelledby="faq-heading"
      >
        <div className={cn(styles["frame"], styles["learn"])}>
          <div data-reveal="self">
            <p className={styles["label"]}>Questions</p>
            <h2 id="faq-heading" className={styles["sectionTitle"]}>
              What to expect
            </h2>
          </div>
          {/* Each question settles in after the one above it. */}
          <dl className={styles["faq"]} data-reveal="group">
            {FAQ.map(({ question, answer }, index) => (
              <div key={question} style={stagger(index + 1)}>
                <dt>{question}</dt>
                <dd>{answer}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section
        id="updates"
        className={styles["section"]}
        aria-labelledby="updates-heading"
      >
        <div className={cn(styles["frame"], styles["learn"])}>
          <div>
            <p className={styles["label"]}>Updates</p>
            <h2 id="updates-heading" className={styles["sectionTitle"]}>
              Hear about cancellations and new nights
            </h2>
          </div>
          {intakeEnabled ? (
            <CohortInterestForm cohortGroups={[]} source="landing" />
          ) : (
            <p className={styles["prose"]}>
              Email updates are paused right now. The schedule above is always
              current, and you can add it to your calendar.
            </p>
          )}
        </div>
      </section>

      <section
        id="learn-more"
        className={styles["section"]}
        aria-labelledby="learn-heading"
      >
        <div
          className={cn(styles["frame"], styles["learn"])}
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
              {address}. 469 Franklin is independently operated.{" "}
              <a
                className={styles["textLink"]}
                href={OPEN_COHORT_INTEREST.operatorSite}
                target="_blank"
                rel="noreferrer"
              >
                469franklin.com <span aria-hidden="true">↗</span>
              </a>
            </p>
            <UpdatesAction />
          </div>
        </div>
      </section>
    </article>
  );
}
