import { JetBrains_Mono } from "next/font/google";
import { Link } from "next-view-transitions";
import type { CSSProperties } from "react";

import {
  FieldBackground,
  PileBackground,
  TrailsBackground,
} from "./Backgrounds";
import styles from "./BuildSeason.module.css";
import { FilmHero } from "./FilmHero";
import { buildSeasonLive, type PileJob } from "./liveData";
import { Dock, FlapsOnView, ScrollReveal } from "./Motion";
import { buildSeasonPieces } from "./pieceData";
import { Pieces } from "./Pieces";
import { BarSignup, ListSignup } from "./Waitlist";

import type { BuildSeasonPieceId } from "@/buildSeason/pieces";
import { SplitFlap } from "@/components/public/cohort/SplitFlap";
import { cn } from "@/lib/utils";

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-bs-mono",
  display: "swap",
});

/** Where each card in the pile lands: share of the free width, y (px),
    rotation (deg), and its depth, which sets how far it drifts on scroll. */
const PILE: readonly (readonly [number, number, number, number])[] = [
  [0.06, 40, -9, 1.2],
  [0.45, 10, 4, 0.6],
  [0.85, 60, -3, 1.4],
  [0.23, 250, 7, 0.8],
  [0.64, 230, -6, 1.1],
  [1, 300, 10, 0.7],
];

const count = new Intl.NumberFormat("en-US");

function JobCard({ job }: { job: PileJob }) {
  return (
    <article
      className={styles["application"]}
      aria-label={`${job.title} at ${job.employer}`}
    >
      <div className={styles["appBody"]}>
        <header className={styles["appHead"]}>
          <h3>{job.title}</h3>
          <p>{job.employer}</p>
        </header>
        <section className={styles["appGroup"]}>
          <h4>Pay</h4>
          <p className={styles["jobPay"]}>{job.pay}</p>
        </section>
        <section className={styles["appGroup"]}>
          <h4>Where</h4>
          <p className={styles["appSkills"]}>{job.place}</p>
        </section>
      </div>
      <footer className={styles["appStatus"]}>
        <span className={styles["tag"]}>PAY POSTED</span>
        <span>{job.listed}</span>
      </footer>
    </article>
  );
}

/** The whole Build Season page; `open` arrives with that folder's sheet open. */
export function BuildSeasonView({ open }: { open?: BuildSeasonPieceId }) {
  const live = buildSeasonLive();
  const openJobs = `${count.format(live.jobs)} JOBS`;
  return (
    <div data-bs-page className={cn(styles["page"], mono.variable)}>
      {/* The site nav steps aside here; the floating rocket is the only way out. */}
      <style>{"[data-public-shell-nav]{display:none}"}</style>
      <Dock />
      <ScrollReveal />
      <section className={styles["hero"]}>
        <FilmHero openJobs={openJobs} />
        <div className={styles["heroCopy"]}>
          <h1>Build Season 2027: Buffalo&rsquo;s work, in the open.</h1>
          <p>
            What Buffalo Projects builds next: every job in Western New York as
            open data, a monthly report on who&rsquo;s hiring, and a profile
            that keeps what you&rsquo;ve built.
          </p>
        </div>
        <div className={styles["bar"]}>
          <div className={styles["opens"]}>
            <span className={styles["label"]}>Open right now</span>
            <span className="sr-only">{openJobs}</span>
            <SplitFlap text={openJobs} className={styles["flapsSmall"]} />
          </div>
          <BarSignup />
        </div>
      </section>

      <section className={styles["pile"]} aria-labelledby="pile-heading">
        <PileBackground />
        <div className={styles["pileInner"]}>
          <div className={styles["pileCopy"]}>
            <span className="sr-only">{live.employers}</span>
            <FlapsOnView
              text={String(live.employers)}
              className={styles["flapsCount"]}
            />
            <h2 id="pile-heading" data-reveal>
              employers&rsquo; hiring systems, checked every morning.
            </h2>
            <p data-reveal style={{ "--i": 1 } as CSSProperties}>
              Western New York&rsquo;s jobs are spread across dozens of career
              sites. We pull them into one list, with the pay each employer
              posted, and publish it free for anyone to use.
            </p>
            <p
              className={styles["source"]}
              data-reveal
              style={{ "--i": 2 } as CSSProperties}
            >
              Live postings from the{" "}
              <Link href="/data/jobs">Buffalo Projects jobs data</Link>.
            </p>
          </div>
          <div
            className={styles["pileCards"]}
            aria-label="Six open jobs"
            data-reveal
            style={{ "--i": 2 } as CSSProperties}
          >
            {live.pile.map((job, index) => {
              const [x, y, r, depth] = PILE[index] ?? [0, 0, 0, 1];
              return (
                <div
                  key={job.id}
                  className={styles["pileCard"]}
                  style={
                    {
                      "--x": x,
                      "--y": `${y}px`,
                      "--r": `${r}deg`,
                      "--p": depth,
                    } as CSSProperties
                  }
                >
                  <JobCard job={job} />
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className={styles["flip"]} aria-labelledby="flip-heading">
        <FieldBackground />
        <div className={styles["flipInner"]}>
          <h2 id="flip-heading" data-reveal>
            What we&rsquo;re building.
          </h2>
          <p
            className={styles["flipSub"]}
            data-reveal
            style={{ "--i": 1 } as CSSProperties}
          >
            Some of it is live, some is in testing, some is later. Open a folder
            to read more, and we&rsquo;ll tell you when it&rsquo;s ready.
          </p>
          <Pieces pieces={buildSeasonPieces(live)} open={open} />
        </div>
      </section>

      <section
        id="list"
        className={styles["list"]}
        aria-labelledby="list-heading"
      >
        <TrailsBackground />
        <div className={styles["listInner"]}>
          <h2 id="list-heading" className={styles["label"]} data-reveal>
            Hear first
          </h2>
          <span className="sr-only">What ships next</span>
          <FlapsOnView
            text="WHAT SHIPS NEXT"
            className={styles["flapsDate"]}
            wrapClassName={styles["flapsWrapCenter"]}
          />
          <p className={styles["listLine"]} data-reveal>
            One email when each piece ships. Nothing else.
          </p>
          <ListSignup />
        </div>
      </section>
    </div>
  );
}
