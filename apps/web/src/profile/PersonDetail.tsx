"use client";

import { AnimatePresence } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { AgreementPanel } from "./AgreementPanel";
import styles from "./Instrument.module.css";
import list from "./Lists.module.css";
import { plural } from "./modelShared";
import { Icon, Lines, Reply, Thumb, useSay } from "./parts";
import type { PersonModel, TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

/**
 * Everything between you and one person, opened under their lane. Their
 * question is the plate, because it is yours to answer. Looking at it is what
 * marks their news as seen.
 */
export function PersonDetail({
  person,
  model,
  actions,
}: {
  person: PersonModel;
  model: TableModel;
  actions: ProfileActions;
}) {
  const say = useSay();
  const [sending, setSending] = useState<string | null>(null);
  const [agreeing, setAgreeing] = useState(false);
  const unseen = person.unseen.join(" ");
  const { seen } = actions;
  // Said once per exchange, however often the effect runs.
  const looked = useRef(new Set<string>());
  useEffect(() => {
    const fresh = unseen
      .split(" ")
      .filter((id) => id && !looked.current.has(id));
    if (fresh.length > 0) {
      for (const id of fresh) {
        looked.current.add(id);
      }
      seen(fresh);
    }
  }, [seen, unseen]);

  // On their own sheet every line is with them: their name goes from each.
  const ownLines = person.lines.map((line) => ({
    ...line,
    lead: line.lead.replace(`, sent to ${person.name}`, ""),
    detail: line.detail
      ?.replace(`${person.name} · `, "")
      .replace(/^withdrawn/, "link taken back"),
  }));
  const has = new Set(person.projects.map((project) => project.name));
  const more = model.rows.filter((row) => row.projectId && !has.has(row.name));

  return (
    <div className={`${styles["split"]} ${styles["swap"]}`}>
      <div className={styles["block"]}>
        {person.question ? (
          <div className={styles["card"]}>
            <div className={styles["spread"]}>
              <span className={styles["word"]} data-tone="yours">
                Yours to answer
              </span>
              <span className={styles["mono"]}>
                {person.askedAbout
                  ? `through ${person.askedAbout}`
                  : person.sub}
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
        <div className={styles["linesInset"]}>
          <Lines
            lines={ownLines}
            actions={actions}
            label={`Between you and ${person.name}`}
          />
        </div>
      </div>
      <dl className={list["facts"]}>
        {person.projects.length > 0 ? (
          <div>
            <dt>Has</dt>
            <dd className={list["has"]}>
              {person.projects.map((project) => (
                <span key={project.name}>
                  <Thumb
                    name={project.name}
                    picture={project.picture}
                    size="cover"
                  />
                  {project.name}
                </span>
              ))}
            </dd>
          </div>
        ) : null}
        <div>
          <dt>Opens</dt>
          <dd>
            {person.opensTotal === 0
              ? "Not opened yet"
              : `${plural(person.opensTotal, "open", "opens", true)}, last ${person.lastOpen ?? ""}`}
          </dd>
        </div>
      </dl>
      <div className={list["personActions"]}>
        {more.length > 0 ? (
          <div className={list["sendRow"]}>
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
                      .then(async ({ url, undo }) => {
                        await navigator.clipboard.writeText(url);
                        return undo;
                      })
                      .then(
                        (undo) =>
                          say({
                            text: `Link to ${row.name} copied for ${person.name}. Undo stops it opening.`,
                            undo: () => {
                              undo().catch(() =>
                                say({
                                  text: `Couldn’t take the link back. It still opens.`,
                                  keep: true,
                                }),
                              );
                            },
                          }),
                        () =>
                          say({
                            text: `Couldn’t make a link to ${row.name}. Try again.`,
                            keep: true,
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
      </div>
    </div>
  );
}
