import {
  ArrowRight,
  Briefcase,
  Buildings,
  CalendarBlank,
  MapPin,
  Sparkle,
} from "@phosphor-icons/react/dist/ssr";
import Image from "next/image";
import Link from "next/link";

import styles from "./MapAccents.module.css";

import { PUBLIC_EDITORIAL } from "@/tokens";

const palette = [
  {
    className: styles["swatchPaper"],
    name: "Paper",
    value: PUBLIC_EDITORIAL.canvas,
  },
  {
    className: styles["swatchIce"],
    name: "Ice",
    value: PUBLIC_EDITORIAL.map.water,
  },
  {
    className: styles["swatchSage"],
    name: "Map sage",
    value: PUBLIC_EDITORIAL.map.park,
  },
  {
    className: styles["swatchBlue"],
    name: "Active blue",
    value: PUBLIC_EDITORIAL.accent,
  },
  {
    className: styles["swatchInk"],
    name: "Harbor ink",
    value: PUBLIC_EDITORIAL.ink,
  },
];

function StudyHeader() {
  return (
    <header className={styles["header"]}>
      <div>
        <p>Map accent study</p>
        <h1>One civic material system.</h1>
        <span>
          Warm paper and map sage stay structural. Ice blue carries atmosphere.
          Clear Buffalo blue appears only when something is active.
        </span>
      </div>
      <Link href="/design/apple-map-options">Back to map options</Link>
    </header>
  );
}

function Palette() {
  return (
    <section
      className={styles["palette"]}
      aria-label="Proposed accent palette"
    >
      {palette.map((color) => (
        <div key={color.name}>
          <i className={color.className} />
          <span>{color.name}</span>
          <code>{color.value}</code>
        </div>
      ))}
    </section>
  );
}

function ContextBand() {
  return (
    <article className={styles["study"]}>
      <header className={styles["studyCopy"]}>
        <span>01 / context band</span>
        <div>
          <h2>Let the city tint the rail.</h2>
          <p>
            A very quiet map illustration can join the eggshell rail to the live
            map. It should sit behind orientation, never behind the result list.
          </p>
        </div>
      </header>
      <div className={styles["contextPreview"]}>
        <div className={styles["contextImage"]}>
          <Image
            alt="Generated editorial illustration of Buffalo's winter-lit street grid and waterfront"
            fill
            priority
            sizes="(max-width: 900px) 100vw, 1180px"
            src="/design/map-accents/buffalo-atmosphere.png"
          />
          <span>Generated illustration</span>
        </div>
        <div className={styles["contextText"]}>
          <span>Buffalo / Western New York</span>
          <h3>Buffalo right now</h3>
          <p>644 jobs · 67 events · 32 places</p>
          <button type="button">
            <Sparkle aria-hidden weight="fill" /> Ask the map
            <ArrowRight aria-hidden />
          </button>
        </div>
        <nav
          className={styles["layers"]}
          aria-label="Illustrative map layers"
        >
          <span data-active="true">
            <Briefcase aria-hidden /> Jobs <small>644</small>
          </span>
          <span>
            <CalendarBlank aria-hidden /> Events <small>67</small>
          </span>
          <span>
            <Buildings aria-hidden /> Places <small>32</small>
          </span>
        </nav>
      </div>
    </article>
  );
}

function SelectedPlace() {
  return (
    <article className={styles["study"]}>
      <header className={styles["studyCopy"]}>
        <span>02 / selected place</span>
        <div>
          <h2>Warmth belongs to the place, not the controls.</h2>
          <p>
            Brick and sage can make a selected place feel physical. The UI stays
            paper, ink, and blue so selection remains obvious.
          </p>
        </div>
      </header>
      <div className={styles["placePreview"]}>
        <Image
          alt="Generated editorial illustration of a brick workshop threshold in winter light"
          fill
          sizes="(max-width: 900px) 100vw, 1180px"
          src="/design/map-accents/selected-place.png"
        />
        <span className={styles["imageLabel"]}>Generated illustration</span>
        <div className={styles["placeCard"]}>
          <span>
            <MapPin aria-hidden weight="fill" /> Selected place
          </span>
          <h3>469 Franklin Makerspace</h3>
          <p>Planned first Open Cohort location</p>
          <small>469 Franklin Street, Buffalo, NY 14202</small>
          <div>
            <button type="button">View on map</button>
            <button type="button">See source</button>
          </div>
        </div>
      </div>
    </article>
  );
}

function CohortCallout() {
  return (
    <article className={styles["study"]}>
      <header className={styles["studyCopy"]}>
        <span>03 / Open Cohort</span>
        <div>
          <h2>Use the darkest shade once.</h2>
          <p>
            The cohort callout can carry the deep ink surface because it is the
            handoff from finding something to making something.
          </p>
        </div>
      </header>
      <div className={styles["cohortPreview"]}>
        <Image
          alt="Generated illustrative scene of people working together at a table in winter light"
          fill
          sizes="(max-width: 900px) 100vw, 1180px"
          src="/design/map-accents/open-cohort.png"
        />
        <span className={styles["imageLabel"]}>Generated illustration</span>
        <div className={styles["cohortCopy"]}>
          <span>
            <Sparkle aria-hidden weight="fill" /> Planned, free, in person
          </span>
          <h3>Bring what you are trying to make.</h3>
          <p>
            Open Cohort is a planned room for people across Buffalo and Western
            New York learning or building with AI. Beginners belong.
          </p>
          <Link href="/open-cohort">
            Tell me when it opens <ArrowRight aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function MapAccents() {
  return (
    <main className={styles["page"]}>
      <StudyHeader />
      <Palette />
      <section
        className={styles["studies"]}
        aria-label="Accent placement studies"
      >
        <ContextBand />
        <SelectedPlace />
        <CohortCallout />
      </section>
    </main>
  );
}
