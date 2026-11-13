"use client";

import { AnimatePresence } from "motion/react";
import { useEffect, useState } from "react";

import { AgreementPanel } from "./AgreementPanel";
import styles from "./Instrument.module.css";
import {
  Bars,
  Face,
  Icon,
  Lines,
  Readout,
  Reply,
  Thumb,
  useSay,
} from "./parts";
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
  const say = useSay();
  const [chosen, setChosen] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const [agreeing, setAgreeing] = useState(false);
  const person =
    model.people.find((item) => item.id === chosen) ?? model.people[0];
  // Looking at a person is what marks their news as seen.
  const unseen = person?.unseen.join(" ") ?? "";
  const { seen } = actions;
  useEffect(() => {
    if (unseen) {
      seen(unseen.split(" "));
    }
  }, [seen, unseen]);

  if (!person) {
    return (
      <div className={styles["states"]}>
        <h1 className={styles["statement"]}>Nobody yet.</h1>
        <p className={styles["muted"]}>
          Send a project to someone and they appear here, with what they opened
          and what they asked.
        </p>
      </div>
    );
  }

  const has = new Set(person.projects.map((project) => project.name));
  const more = model.rows.filter((row) => row.projectId && !has.has(row.name));

  return (
    <>
      <div
        key={person.id}
        className={`${styles["personHead"]} ${styles["swap"]}`}
      >
        <Face person={person} size={96} />
        <div className={styles["headerTitle"]}>
          <h1 className={styles["display"]}>{person.name}</h1>
          <span className={styles["mono12"]}>{person.sub}</span>
        </div>
      </div>
      {model.people.length > 1 ? (
        <nav className={styles["people"]} aria-label="People">
          {model.people.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === person.id}
              onClick={() => {
                setChosen(item.id);
                setAgreeing(false);
              }}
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
      <div
        key={`${person.id}-body`}
        className={`${styles["split"]} ${styles["swap"]}`}
      >
        <div className={styles["block"]}>
          {person.question ? (
            <div className={styles["card"]}>
              <div className={styles["spread"]}>
                <span className={styles["word"]} data-tone="yours">
                  Yours to answer
                </span>
                <span className={styles["mono"]}>{person.sub}</span>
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
          <div className={styles["linesInset"]}>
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
          {more.length > 0 ? (
            <div className={styles["block"]}>
              <span className={styles["label"]}>
                Send {person.name.split(" ")[0]} a project
              </span>
              <div className={styles["chips"]}>
                {more.map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    className={styles["chip"]}
                    disabled={sending !== null}
                    onClick={() => {
                      setSending(row.id);
                      actions
                        .send({ row, to: person.name, note: "" })
                        .then((url) => navigator.clipboard.writeText(url))
                        .then(
                          () =>
                            say({
                              text: `Link to ${row.name} copied. Paste it to ${person.name}.`,
                            }),
                          () =>
                            say({
                              text: `Couldn’t make a link to ${row.name}. Try again.`,
                            }),
                        )
                        .finally(() => setSending(null));
                    }}
                  >
                    <Thumb
                      name={row.name}
                      picture={row.picture}
                      mark={row.icon}
                      size="cover"
                    />
                    {sending === row.id ? "Making the link" : row.name}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <div className={styles["anchor"]}>
            <button
              type="button"
              className={styles["quiet"]}
              aria-expanded={agreeing}
              onClick={() => setAgreeing((open) => !open)}
            >
              <Icon name="plus" />
              Write an agreement
            </button>
            <AnimatePresence>
              {agreeing ? (
                <AgreementPanel
                  key={person.id}
                  to={person.name}
                  projects={model.projects}
                  actions={actions}
                  onClose={() => setAgreeing(false)}
                />
              ) : null}
            </AnimatePresence>
          </div>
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
