"use client";

import { useState } from "react";

import styles from "./Instrument.module.css";
import { Bars, Face, Lines, Readout, Reply, Thumb } from "./parts";
import type { TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

/**
 * People: everyone you have something with, one at a time. For the person in
 * view, everything between you and nothing else. Their question is the plate,
 * because it is yours to answer.
 */
export function PeopleScreen({
  model,
  actions,
}: {
  model: TableModel;
  actions: ProfileActions;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const person =
    model.people.find((item) => item.id === chosen) ?? model.people[0];

  if (!person) {
    return (
      <div className={styles["states"]}>
        <p className={styles["statement"]}>Nobody yet.</p>
        <p className={styles["muted"]}>
          Send a project to someone and they appear here, with what they opened
          and what they asked.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className={styles["personHead"]}>
        <Face person={person} size={96} />
        <div className={styles["headerTitle"]}>
          <h1 className={styles["display"]}>{person.name}</h1>
          <span className={styles["mono12"]}>{person.sub.toLowerCase()}</span>
        </div>
      </div>
      {model.people.length > 1 ? (
        <nav className={styles["people"]} aria-label="People">
          {model.people.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === person.id}
              onClick={() => setChosen(item.id)}
            >
              <Face person={item} />
              {item.name}
              {item.question ? (
                <span className={styles["word"]} data-tone="yours">
                  asked
                </span>
              ) : null}
            </button>
          ))}
        </nav>
      ) : null}
      <div className={styles["split"]} style={{ paddingTop: 24 }}>
        <div className={styles["block"]}>
          {person.question ? (
            <div className={styles["card"]}>
              <div className={styles["spread"]}>
                <span className={styles["word"]} data-tone="yours">
                  Yours to answer
                </span>
                <span className={styles["mono"]}>
                  {person.sub.toLowerCase()}
                </span>
              </div>
              <p className={styles["title"]}>
                {person.question.question.replace(`${person.name} asks: `, "")}
              </p>
              <Reply
                key={person.question.id}
                question={person.question}
                onAnswer={actions.answer}
              />
            </div>
          ) : null}
          <div style={{ padding: "0 24px" }}>
            <Lines
              lines={person.lines}
              actions={actions}
              label={`Between you and ${person.name}`}
            />
          </div>
        </div>
        <div className={styles["readouts"]}>
          {person.projects.length > 0 ? (
            <div className={styles["block"]}>
              <span className={styles["label"]}>Has</span>
              <div className={styles["sent"]}>
                {person.projects.map((project) => (
                  <span key={project.name}>
                    <Thumb name={project.name} picture={project.picture} />
                    {project.name}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
          <div className={styles["block"]}>
            <span className={styles["label"]}>Opens, last 12 weeks</span>
            <Bars
              weeks={person.opens}
              label={`${person.opensTotal} opens in twelve weeks`}
            />
            {person.opensTotal === 0 ? (
              <span className={styles["mono"]}>not opened yet</span>
            ) : (
              <span className={styles["actions"]}>
                <Readout value={person.opensTotal} unit="opens" />
                <span className={styles["mono"]}>
                  last {person.lastOpen ?? ""}
                </span>
              </span>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
