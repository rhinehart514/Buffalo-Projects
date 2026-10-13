import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import o13 from "../October13.module.css";

import { DIRECTIONS_URL, LEGEND, PRINT_PATH, SCHEDULE } from "./content";
import styles from "./OpenHouse.module.css";

import { OPENING_NIGHT } from "@/incubator/openingNight";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";

const SITE_URL = "https://buffaloprojects.com";
const PATH = `${WEEKLY_COHORT_NIGHT.path}/open-house`;
const TITLE = "Open house, October 13 | Buffalo Projects";
const DESCRIPTION =
  "Tonight’s open house at 469 Franklin, 6–9 pm: what happens when and where to park.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}${PATH}` },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}${PATH}`,
    siteName: "Buffalo Projects",
    images: [{ url: `${SITE_URL}/og-image.png`, width: 1200, height: 630 }],
    type: "website",
    locale: "en_US",
  },
};

/** 24-hour clock for a schedule row, for the <time> element. */
const clock = (time: string) => {
  const [hour = "0", minute = "00"] = time.split(":");
  return `${OPENING_NIGHT.date}T${String(Number(hour) + 12).padStart(2, "0")}:${minute}`;
};

export default function OpenHousePage() {
  return (
    <article className={`${o13["page"]} ${styles["openHouse"]}`}>
      <header className={styles["hero"]}>
        <div className={o13["frame"]}>
          <p className={styles["eyebrow"]}>
            Opening night · Tuesday, October 13 · {OPENING_NIGHT.hours}
          </p>
          <h1 className={styles["headline"]}>Open house.</h1>
          <p className={styles["lead"]}>
            {OPENING_NIGHT.address.replace(", NY", "")}. Drop in anytime.{" "}
            {OPENING_NIGHT.cost}.
          </p>
        </div>
      </header>

      <div className={`${o13["frame"]} ${styles["grid"]}`}>
        <section aria-labelledby="tonight-heading">
          <h2 id="tonight-heading" className="sr-only">
            Tonight
          </h2>
          <ol className={styles["schedule"]}>
            {SCHEDULE.map(({ time, text }) => (
              <li key={time}>
                <time className={styles["time"]} dateTime={clock(time)}>
                  {time}
                </time>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="parking-heading">
          <h2 id="parking-heading" className="sr-only">
            Parking
          </h2>
          <figure className={styles["map"]}>
            <Image
              src="/places/469-franklin/parking-map.webp"
              alt="Map of the blocks around 469 Franklin Street. Free street parking runs along Franklin Street, and the accessible spot is across the street from the building."
              width={1408}
              height={1200}
              sizes="(max-width: 720px) 100vw, 36rem"
              priority
            />
          </figure>
          <ul className={styles["legend"]}>
            {LEGEND.map(({ mark, text }) => (
              <li key={mark}>
                <span
                  className={styles["mark"]}
                  data-mark={mark}
                  aria-hidden="true"
                />
                {text}
              </li>
            ))}
          </ul>
          <p className={styles["directions"]}>
            <a className={o13["textLink"]} href={DIRECTIONS_URL}>
              Get directions <span aria-hidden="true">→</span>
            </a>
          </p>
        </section>
      </div>

      <footer className={styles["foot"]}>
        <div className={`${o13["frame"]} ${styles["footRow"]}`}>
          <a className={o13["textLink"]} href={PRINT_PATH}>
            Print this page (PDF)
          </a>
          <Link className={o13["textLink"]} href={WEEKLY_COHORT_NIGHT.path}>
            Every Tuesday after tonight <span aria-hidden="true">→</span>
          </Link>
        </div>
      </footer>
    </article>
  );
}
