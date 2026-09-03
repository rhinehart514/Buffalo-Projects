"use client";

import {
  AnimatePresence,
  LayoutGroup,
  LazyMotion,
  domAnimation,
  m,
  useReducedMotion,
} from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import styles from "./FrontierLab.module.css";
import {
  findSignal,
  LENS_COPY,
  LENS_LABELS,
  type Lens,
  SIGNALS,
  type SignalId,
} from "./frontierRecords";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { Button } from "@/components/ui/Button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowUpRight, Cube, Radio, Scan } from "@/icons";
import { DURATION, EASE } from "@/lib/animations";

const LENS_ICONS = {
  network: Scan,
  projects: Cube,
  signals: Radio,
} as const;

function SignalMark({ selected }: { selected: boolean }) {
  return (
    <span className={styles["signalMark"]} data-selected={selected}>
      <span />
    </span>
  );
}

interface FieldViewProps {
  selectedSignalId: SignalId;
  selectSignal: (signalId: SignalId) => void;
}

function ProjectField({ selectedSignalId, selectSignal }: FieldViewProps) {
  return (
    <div className={styles["projectField"]}>
      <div className={styles["projectRecord"]}>
        <div className={styles["projectRecordHeader"]}>
          <span>Active Project / BP-03</span>
          <i>In motion</i>
        </div>
        <div className={styles["projectObjective"]}>
          <small>Objective</small>
          <strong>Make the next build possible.</strong>
          <p>
            Turn interest into a working cohort with a clear room, operating
            rhythm, and first useful result.
          </p>
        </div>
        <div className={styles["projectProgress"]}>
          <span>03 / 05 decisions resolved</span>
          <div>
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
        </div>
        <div className={styles["workstream"]}>
          {selectedSignalId === "foundry" ? (
            <Button
              variant="ghost"
              size="content"
              data-selected
              aria-pressed={true}
              onClick={() => selectSignal("foundry")}
            >
              <span>04</span>
              <strong>The Foundry</strong>
              <small>Selected Project context</small>
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="content"
            data-selected={selectedSignalId === "cohort"}
            aria-pressed={selectedSignalId === "cohort"}
            onClick={() => selectSignal("cohort")}
          >
            <span>01</span>
            <strong>Open Cohort</strong>
            <small>Registration open</small>
          </Button>
          <Button
            variant="ghost"
            size="content"
            data-selected={selectedSignalId === "franklin"}
            aria-pressed={selectedSignalId === "franklin"}
            onClick={() => selectSignal("franklin")}
          >
            <span>02</span>
            <strong>Confirm the room</strong>
            <small>Owner response due</small>
          </Button>
          <Button
            variant="ghost"
            size="content"
            data-selected={selectedSignalId === "arca"}
            aria-pressed={selectedSignalId === "arca"}
            onClick={() => selectSignal("arca")}
          >
            <span>03</span>
            <strong>Match the first work</strong>
            <small>10 openings found</small>
          </Button>
        </div>
      </div>
    </div>
  );
}

function IntelligenceField({ selectedSignalId, selectSignal }: FieldViewProps) {
  return (
    <div className={styles["intelligenceField"]}>
      <div className={styles["intelligenceHeader"]}>
        <span>Source</span>
        <span>Finding</span>
        <span>State</span>
        <span>Freshness</span>
      </div>
      {SIGNALS.map((signal, index) => (
        <Button
          variant="ghost"
          size="content"
          key={signal.id}
          data-selected={signal.id === selectedSignalId}
          aria-pressed={signal.id === selectedSignalId}
          onClick={() => selectSignal(signal.id)}
        >
          <span>
            <i>{String(index + 1).padStart(2, "0")}</i>
            {signal.source}
          </span>
          <strong>{signal.activity}</strong>
          <em>{signal.confidence}</em>
          <small>{signal.updated}</small>
        </Button>
      ))}
    </div>
  );
}

function NetworkField({ selectedSignalId, selectSignal }: FieldViewProps) {
  return (
    <>
      <svg
        className={styles["networkLines"]}
        viewBox="0 0 1000 700"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M90 590 C240 480 330 410 450 336 S710 140 900 110" />
        <path d="M150 160 C280 250 330 340 450 336 S650 390 820 420" />
        <path d="M450 336 C520 430 550 500 580 520" />
        <path d="M580 520 C670 500 730 450 820 420" />
      </svg>
      <div className={styles["signalField"]}>
        {SIGNALS.map((signal) => {
          const selected = signal.id === selectedSignalId;
          return (
            <Button
              variant="ghost"
              size="content"
              key={signal.id}
              className={styles["signal"]}
              style={{ left: signal.position.x, top: signal.position.y }}
              data-selected={selected}
              aria-pressed={selected}
              aria-label={`${signal.kind}: ${signal.label}`}
              onClick={() => selectSignal(signal.id)}
            >
              {selected ? (
                <m.span
                  layoutId="active-signal"
                  className={styles["activeSignal"]}
                />
              ) : null}
              <SignalMark selected={selected} />
              <span className={styles["signalLabel"]}>
                <small>{signal.kind}</small>
                <strong>{signal.label}</strong>
              </span>
            </Button>
          );
        })}
      </div>
    </>
  );
}

export function FrontierLab() {
  const [lens, setLens] = useState<Lens>("projects");
  const [selectedSignalId, setSelectedSignalId] = useState<SignalId>("cohort");
  const reducedMotion = useReducedMotion() ?? false;
  const selectedSignal = findSignal(selectedSignalId);
  const lensCopy = LENS_COPY[lens];

  const contentTransition = reducedMotion
    ? { duration: 0 }
    : { duration: DURATION.move, ease: EASE.gentle };

  return (
    <LazyMotion features={domAnimation} strict>
      <main className={`bp-system ${styles["page"]}`} data-frontier-lab>
        <section
          className={styles["labShell"]}
          aria-label="Buffalo Projects product system"
        >
          <header className={styles["topbar"]}>
            <Link
              href="/"
              className={styles["brand"]}
              aria-label="Buffalo Projects"
            >
              <BuffaloProjectsMark className={styles["brandMark"]} />
              <span>Buffalo Projects</span>
            </Link>
            <p className={styles["studyContext"]}>
              <span>Product study</span>
              One record, three views
            </p>
          </header>

          <LayoutGroup id="frontier-lab">
            <div className={styles["instrument"]}>
              <section className={styles["field"]} data-lens={lens}>
                <div className={styles["fieldGrid"]} aria-hidden="true" />
                <AnimatePresence mode="wait" initial={false}>
                  <m.div
                    key={lens}
                    className={styles["fieldIntro"]}
                    initial={{ opacity: 0, y: reducedMotion ? 0 : 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: reducedMotion ? 0 : -6 }}
                    transition={contentTransition}
                  >
                    <p>{lensCopy.eyebrow}</p>
                    <h1>{lensCopy.title}</h1>
                    <span>{lensCopy.detail}</span>
                  </m.div>
                </AnimatePresence>

                <AnimatePresence mode="wait" initial={false}>
                  <m.div
                    key={`${lens}-field`}
                    className={styles["fieldView"]}
                    initial={{ opacity: 0, y: reducedMotion ? 0 : 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: reducedMotion ? 0 : -6 }}
                    transition={contentTransition}
                  >
                    {lens === "projects" ? (
                      <ProjectField
                        selectedSignalId={selectedSignalId}
                        selectSignal={setSelectedSignalId}
                      />
                    ) : null}
                    {lens === "signals" ? (
                      <IntelligenceField
                        selectedSignalId={selectedSignalId}
                        selectSignal={setSelectedSignalId}
                      />
                    ) : null}
                    {lens === "network" ? (
                      <NetworkField
                        selectedSignalId={selectedSignalId}
                        selectSignal={setSelectedSignalId}
                      />
                    ) : null}
                  </m.div>
                </AnimatePresence>
              </section>

              <aside
                className={styles["inspector"]}
                aria-label="Selected record"
              >
                <div className={styles["inspectorHeader"]}>
                  <span>{selectedSignal.kind}</span>
                  <span>{selectedSignal.confidence}</span>
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  <m.div
                    key={selectedSignal.id}
                    className={styles["inspectorBody"]}
                    initial={{ opacity: 0, x: reducedMotion ? 0 : 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: reducedMotion ? 0 : -8 }}
                    transition={contentTransition}
                  >
                    <span className={styles["objectIndex"]}>
                      BP /{" "}
                      {String(
                        SIGNALS.findIndex(
                          (signal) => signal.id === selectedSignal.id,
                        ) + 1,
                      ).padStart(2, "0")}
                    </span>
                    <h2>{selectedSignal.label}</h2>
                    <p>{selectedSignal.activity}</p>

                    <section className={styles["decision"]}>
                      <span>Next action</span>
                      <h3>{selectedSignal.nextAction.title}</h3>
                      <p>{selectedSignal.nextAction.detail}</p>
                    </section>

                    <dl className={styles["facts"]}>
                      <div>
                        <dt>Location</dt>
                        <dd>{selectedSignal.location}</dd>
                      </div>
                      <div>
                        <dt>Source</dt>
                        <dd>{selectedSignal.source}</dd>
                      </div>
                      <div>
                        <dt>Updated</dt>
                        <dd>{selectedSignal.updated}</dd>
                      </div>
                    </dl>

                    <Link
                      href={selectedSignal.href}
                      className={styles["openAction"]}
                    >
                      {selectedSignal.nextAction.label}
                      <ArrowUpRight aria-hidden="true" />
                    </Link>
                  </m.div>
                </AnimatePresence>
              </aside>
            </div>

            <div className={styles["lensDock"]}>
              <Tabs
                value={lens}
                onValueChange={(value: Lens) => setLens(value)}
                className={styles["lensTabs"]}
              >
                <TabsList className={styles["lensList"]}>
                  {(Object.keys(LENS_COPY) as Lens[]).map((value) => {
                    const Icon = LENS_ICONS[value];
                    return (
                      <TabsTrigger
                        key={value}
                        value={value}
                        className={styles["lensTab"]}
                      >
                        <Icon aria-hidden="true" />
                        {LENS_LABELS[value]}
                      </TabsTrigger>
                    );
                  })}
                </TabsList>
              </Tabs>
            </div>
          </LayoutGroup>
        </section>

        <section className={styles["systemSection"]}>
          <div className={styles["systemCopy"]}>
            <p>Buffalo Projects / product system 02</p>
            <h2>Familiar, calmer, more capable.</h2>
            <span>
              The rocket, wordmark, warm field, and clear blue remain the brand.
              A quieter type system, generous spacing, and content-led motion
              extend it across Projects, intelligence, operations, and the Map.
            </span>
          </div>
          <figure className={styles["brandkit"]}>
            <Image
              src="/design/frontier-lab/buffalo-frontier-lab-brandkit.png"
              width={2048}
              height={1152}
              sizes="(max-width: 900px) 100vw, 84vw"
              alt="Updated Buffalo Projects brand system preserving the rocket and wordmark across Project, intelligence, operating-room, and Map applications"
            />
            <figcaption>
              Existing identity, extended · internal application study
            </figcaption>
          </figure>
        </section>
      </main>
    </LazyMotion>
  );
}
