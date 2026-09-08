"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

import { providers } from "./sources";
import styles from "./SourceSketch.module.css";

import { Button } from "@/components/ui/Button";
import { Sketch } from "@/map/OrganizationIllustration";

const directions = [
  { name: "Explore", ids: ["lightcast", "linkup", "regrid", "coresignal"] },
  {
    name: "Work",
    question: "Where could I work?",
    detail: "Connect your experience to jobs and skills you could build next.",
    ids: ["linkup", "jobseq", "coresignal", "revelio", "lightcast"],
  },
  {
    name: "Funding",
    question: "What could fund this?",
    detail:
      "Explore grants and contracts that could help a project move forward.",
    ids: ["highergov", "candid", "instrumentl", "govwin"],
  },
  {
    name: "Businesses",
    question: "Who could I build with?",
    detail:
      "Find out more about businesses, their work, and where you might fit.",
    ids: ["data-axle", "crunchbase", "pitchbook", "pdl"],
  },
  {
    name: "Places",
    question: "Where could this happen?",
    detail: "Understand a place, its properties, and the activity around it.",
    ids: ["regrid", "placer"],
  },
] as const;

const publicSources = [
  ["Census", "https://www.census.gov/data.html"],
  ["O*NET", "https://www.onetcenter.org/database.html"],
  ["BLS", "https://www.bls.gov/data/"],
  ["NYS Contract Reporter", "https://www.nyscr.ny.gov/"],
  ["SAM.gov", "https://sam.gov/"],
  ["USAspending", "https://www.usaspending.gov/"],
  ["Grants.gov", "https://www.grants.gov/"],
  ["LEHD / LODES", "https://lehd.ces.census.gov/data/"],
  ["NYS Open Data", "https://data.ny.gov/"],
  ["Buffalo Open Data", "https://data.buffalony.gov/"],
  ["Erie County GIS", "https://www3.erie.gov/gis/"],
] as const;

export function SourceSketch() {
  const sceneRef = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const target = sceneRef.current;
    if (!target) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  const [selected, setSelected] = useState(0);
  const [replay, setReplay] = useState(0);
  const direction = directions[selected] ?? directions[0];
  const sources = direction.ids
    .map((id) => providers.find((provider) => provider.id === id))
    .filter((provider) => provider !== undefined);
  return (
    <section
      ref={sceneRef}
      className={styles["section"]}
      aria-label="Explore possible data sources"
    >
      <div className={styles["composition"]}>
        <div
          className={styles["scene"]}
          key={`${selected}-${replay}`}
          aria-hidden="true"
          data-play={visible}
          data-direction={selected}
        >
          <svg
            className={styles["pencil"]}
            viewBox="0 0 600 380"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
          >
            <path
              d="M82 85l1 7m-4-3 7-1M514 105l1 7m-4-3 7-1M169 292l1 5m-3-2 5-1M415 310l1 6m-4-3 7-1"
              opacity=".4"
            />
            <path
              d="M86 256h1m427-27h1M285 36h1"
              strokeWidth="2"
              opacity=".35"
            />
            <ellipse
              cx="302"
              cy="262"
              rx="27"
              ry="4"
              fill="currentColor"
              stroke="none"
              opacity=".07"
            />
          </svg>
          {sources.map((source, index) => (
            <div
              key={source.id}
              className={styles["provider"]}
              data-slot={index}
              style={
                {
                  "--delay": `${220 + index * 160}ms`,
                  "--tilt": `${[-6, 5, -3, 4, -2][index]}deg`,
                } as CSSProperties
              }
            >
              {"asset" in source ? (
                <Image
                  src={source.asset}
                  width={32}
                  height={32}
                  alt=""
                  unoptimized
                />
              ) : null}
              <span>{source.name}</span>
            </div>
          ))}
          <svg
            className={styles["note"]}
            viewBox="0 0 70 85"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path
              d="M12 10 49 4 62 19 64 70 18 79Z"
              fill="var(--sketch-note-paper)"
            />
            <path d="m49 4 2 17 11-2M25 32l23-5m-22 16 19-4m-18 16 24-5" />
            <path d="m26 63 11-3" stroke="var(--blue)" strokeWidth="3" />
          </svg>
          <div className={styles["notebook"]}>
            <Image
              src="/images/early-access/notebook.png"
              width={1536}
              height={1024}
              alt=""
              sizes="(max-width: 767px) 30vw, 200px"
            />
          </div>
          <div className={styles["rocket"]}>
            <Sketch crop={[700, 670, 470, 530]} source="company-sketches" />
          </div>
          {selected === 0 || selected === 4 ? (
            <>
              <div className={styles["building"]}>
                <Sketch crop={[630, 830, 280, 330]} source="buffalo-sketches" />
              </div>
              <div className={styles["door"]}>
                <Sketch crop={[930, 830, 280, 330]} source="buffalo-sketches" />
              </div>
            </>
          ) : null}
        </div>
      </div>
      <div
        className={styles["choices"]}
        role="group"
        aria-label="Choose a possibility"
      >
        {directions.map((item, index) => (
          <Button
            key={item.name}
            variant="ghost"
            aria-pressed={selected === index}
            onClick={() => setSelected(index)}
            className={styles["choice"]}
          >
            {item.name}
          </Button>
        ))}
      </div>
      <div className={styles["caption"]}>
        <span>Lightcast is coming. More sources to explore.</span>
        <Button
          variant="ghost"
          size="sm"
          className={styles["replay"]}
          onClick={() => setReplay((value) => value + 1)}
        >
          <span aria-hidden="true">↻</span> Replay
        </Button>
      </div>
    </section>
  );
}

export function SourceDetails() {
  return (
    <section className={styles["details"]} aria-label="About the data sources">
      <details className={styles["public"]}>
        <summary>
          <span>Behind the sketch</span>
          <span className={styles["summaryDetail"]}>
            Data sources we’re exploring
          </span>
          <span className={styles["plus"]} aria-hidden="true">
            +
          </span>
        </summary>
        <p>
          We’re bringing in Lightcast data. The other providers shown here are
          under consideration.
        </p>
        <div className={styles["sourceLinks"]} aria-label="Source websites">
          {providers.map((source) => (
            <a key={source.id} href={source.url}>
              {"asset" in source ? (
                <Image
                  src={source.asset}
                  width={24}
                  height={24}
                  alt=""
                  unoptimized
                />
              ) : null}
              <span>{source.name}</span>
            </a>
          ))}
        </div>
      </details>
      <details className={styles["public"]}>
        <summary>
          <span>Public data to build on</span>
          <span className={styles["summaryDetail"]}>
            Federal, New York, and local sources
          </span>
          <span className={styles["plus"]} aria-hidden="true">
            +
          </span>
        </summary>
        <p>
          Public infrastructure we can use to understand local work, funding,
          and places.
        </p>
        <div>
          {publicSources.map(([name, url]) => (
            <a key={name} href={url}>
              {name}
            </a>
          ))}
        </div>
      </details>
    </section>
  );
}
