"use client";

import { useEffect, useState } from "react";

import { DiscoveryStudy } from "./DiscoveryStudy";
import { PublishingStudy } from "./PublishingStudy";
import {
  directions,
  scenarios,
  type Condition,
  type Direction,
  type Scenario,
} from "./study";
import styles from "./Study.module.css";
import { WorkStudy } from "./WorkStudy";

import { Button } from "@/components/ui/Button";

const conditions: readonly Condition[] = [
  "normal",
  "slow",
  "offline",
  "empty",
  "restricted",
];

export function ExperienceStudy() {
  const [ready, setReady] = useState(false);
  const [direction, setDirection] = useState<Direction>("records");
  const [scenario, setScenario] = useState<Scenario>("discover");
  const [condition, setCondition] = useState<Condition>("normal");
  const selected =
    directions.find((item) => item.id === direction) ?? directions[0];
  const task = scenarios.find((item) => item.id === scenario) ?? scenarios[0];

  useEffect(() => setReady(true), []);

  return (
    <div className={styles["study"]} data-study-ready={ready}>
      <header className={styles["lab"]}>
        <p>
          <strong>Experience comparison</strong> · September 6, 2026 · Local
          prototype
        </p>
        <p>
          Source excerpts are dated research. Work, operator records,
          permissions, changes, and publication are simulations. Nothing is sent
          or published.
        </p>
        <nav aria-label="Competing experiences" className={styles["choices"]}>
          {directions.map((item) => (
            <Button
              key={item.id}
              variant="ghost"
              aria-pressed={direction === item.id}
              onClick={() => setDirection(item.id)}
            >
              {item.name}
            </Button>
          ))}
        </nav>
        <nav aria-label="Evaluation scenarios" className={styles["choices"]}>
          {scenarios.map((item) => (
            <Button
              key={item.id}
              variant="ghost"
              aria-pressed={scenario === item.id}
              onClick={() => setScenario(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </nav>
        <details>
          <summary>Task and test conditions</summary>
          <p>{task.task}</p>
          <div className={styles["choices"]} aria-label="Test conditions">
            {conditions.map((item) => (
              <Button
                key={item}
                variant="outline"
                aria-pressed={condition === item}
                onClick={() => setCondition(item)}
              >
                {item}
              </Button>
            ))}
          </div>
          <p>
            Slow simulates a 1.2-second operation. Offline rejects it.
            Restricted removes authority. Empty clears discovery; select it
            before opening another scenario for a blank draft. Previously saved
            work is restored. Change slow/offline conditions without leaving to
            test recovery.
          </p>
        </details>
      </header>
      <p className={styles["hypothesis"]}>{selected.hypothesis}</p>
      <div
        key={`${direction}-${scenario}`}
        data-direction={direction}
        className={styles["experience"]}
      >
        {scenario === "discover" && (
          <DiscoveryStudy direction={direction} condition={condition} />
        )}
        {scenario === "work" && (
          <WorkStudy direction={direction} condition={condition} />
        )}
        {scenario === "publish" && (
          <PublishingStudy direction={direction} condition={condition} />
        )}
      </div>
    </div>
  );
}
