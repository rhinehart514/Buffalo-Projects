"use client";

import { AnimatePresence } from "motion/react";
import { Link } from "next-view-transitions";
import { useState } from "react";

import { ChromeMenu } from "./chrome/ChromeMenu";
import styles from "./Instrument.module.css";
import { PaperPanel } from "./PaperPanel";
import { Icon, useSay } from "./parts";
import type { CallRow, TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

/** A state word that ends in a count ("Missing 2"): the count in Geist Mono. */
export function stateWord(word: string) {
  const count = /^(.*\D)(\d+)$/.exec(word);
  if (!count) {
    return word;
  }
  return (
    <>
      {count[1]}
      <span className={styles["figure"]}>{count[2]}</span>
    </>
  );
}

/**
 * What can be done with one call, opened under its lane: see it, say you
 * applied, bring a project to an event, or open the papers a door asks for.
 * Nothing is sent from here on its own: a role opens on its own page, and a
 * door opens the source it was read from.
 */
export function CallDetail({
  call,
  model,
  actions,
  facts = true,
}: {
  call: CallRow;
  model: TableModel;
  actions: ProfileActions;
  /** Off where a sheet already says who, when and where. */
  facts?: boolean;
}) {
  const say = useSay();
  // The choice shows at once, while it saves, rather than a grey button.
  const [picked, setPicked] = useState<string | null>(null);
  const [noting, setNoting] = useState(false);
  const [papers, setPapers] = useState(false);
  const goingProject = model.projects.find(
    (item) => item.id === call.going?.projectId,
  );
  const goingWord = call.going
    ? (goingProject?.name ?? "Just me")
    : "Going? Pick a project";

  /** A project's id, "none" for on your own, or "out" for not going. */
  function choose(choice: string) {
    const { bring, going } = call;
    if (!bring) {
      return;
    }
    const projectId = choice === "none" || choice === "out" ? null : choice;
    const project = model.projects.find((item) => item.id === projectId);
    const failed = () =>
      say({
        text: `Couldn’t save that for ${bring.event}. Try again.`,
        keep: true,
      });
    const putBack = (back: () => Promise<void>) => () => {
      back().catch(() =>
        say({
          text: `Couldn’t put ${bring.event} back. Try again.`,
          keep: true,
        }),
      );
    };
    setNoting(true);
    setPicked(choice === "out" ? "Not going" : (project?.name ?? "Just me"));
    const settle = () => {
      setNoting(false);
      setPicked(null);
    };
    if (choice === "out" && going) {
      actions
        .unbring(bring, going)
        .then(
          (back) =>
            say({ text: `Not going to ${bring.event}.`, undo: putBack(back) }),
          failed,
        )
        .finally(settle);
      return;
    }
    actions
      .bring(bring, projectId, going)
      .then(
        (back) =>
          say({
            text: going
              ? project
                ? `Bringing ${project.name} to ${bring.event}.`
                : `Going to ${bring.event} on your own.`
              : `You’re going to ${bring.event}${project ? ` with ${project.name}` : ""}.`,
            undo: putBack(back),
          }),
        failed,
      )
      .finally(settle);
  }

  return (
    <div className={`${styles["laneDetail"]} ${styles["swap"]}`}>
      {facts ? (
        <span className={styles["laneFacts"]}>
          <span className={styles["mono12"]}>{call.from}</span>
          {call.score ? (
            <span className={styles["mono12"]}>
              {call.score.met} of {call.score.of} asks
            </span>
          ) : null}
          {call.meta ? (
            <span className={styles["mono"]}>{call.meta}</span>
          ) : null}
        </span>
      ) : null}
      <span className={styles["laneActions"]}>
        {call.external ? (
          <a
            href={call.href}
            target="_blank"
            rel="noreferrer"
            className={styles["quiet"]}
          >
            {call.next}
          </a>
        ) : (
          <Link href={call.href} className={styles["quiet"]}>
            {call.next}
          </Link>
        )}
        {call.door ? (
          <button
            type="button"
            className={styles["quiet"]}
            aria-haspopup="dialog"
            aria-expanded={papers}
            aria-label={`Papers for ${call.name}: ${call.state.word}`}
            onClick={() => setPapers((open) => !open)}
          >
            Papers
            <Icon name="chevronDown" size={14} />
          </button>
        ) : null}
        {call.apply ? (
          <button
            type="button"
            className={styles["quiet"]}
            disabled={noting}
            onClick={() => {
              const { apply } = call;
              if (!apply) {
                return;
              }
              setNoting(true);
              actions
                .applied(apply)
                .then(
                  () =>
                    say({ text: `Noted. ${apply.employer} shows as applied.` }),
                  () =>
                    say({
                      text: `Couldn’t mark ${apply.role} applied. Try again.`,
                      keep: true,
                    }),
                )
                .finally(() => setNoting(false));
            }}
          >
            {noting ? "Noting" : "I applied"}
          </button>
        ) : null}
        {call.bring && model.projects.length === 0 && !call.going ? (
          // Nothing to bring: going is one press, on their own.
          <button
            type="button"
            className={styles["quiet"]}
            disabled={noting}
            onClick={() => {
              const { bring } = call;
              if (!bring) {
                return;
              }
              setNoting(true);
              actions
                .bring(bring, null)
                .then(
                  (back) =>
                    say({
                      text: `You’re going to ${bring.event}.`,
                      undo: () => {
                        back().catch(() =>
                          say({
                            text: `Couldn’t put ${bring.event} back. Try again.`,
                            keep: true,
                          }),
                        );
                      },
                    }),
                  () =>
                    say({
                      text: `Couldn’t save that for ${bring.event}. Try again.`,
                      keep: true,
                    }),
                )
                .finally(() => setNoting(false));
            }}
          >
            {noting ? "Saving" : "I’m going"}
          </button>
        ) : call.bring ? (
          <ChromeMenu
            label={`Going to ${call.name}`}
            // It sits at the foot of a sheet that scrolls: opening upward
            // keeps every project in view.
            placement="above"
            align="start"
            rows={[
              ...model.projects.map((project) => ({
                id: project.id,
                label: project.name,
                checked: call.going?.projectId === project.id,
                onSelect: () => choose(project.id),
              })),
              {
                id: "none",
                label: "Just me",
                checked: Boolean(call.going) && !call.going?.projectId,
                onSelect: () => choose("none"),
              },
              ...(call.going
                ? [
                    {
                      id: "out",
                      label: "Not going",
                      checked: false,
                      onSelect: () => choose("out"),
                    },
                  ]
                : []),
            ]}
            trigger={({ ref, open, menuId, toggle }) => (
              <button
                ref={ref}
                type="button"
                className={styles["chip"]}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-controls={open ? menuId : undefined}
                disabled={noting}
                aria-busy={noting}
                onClick={toggle}
              >
                {noting && picked ? picked : goingWord}
                <Icon name="chevronDown" size={14} />
              </button>
            )}
          />
        ) : null}
      </span>
      <AnimatePresence>
        {papers ? (
          <PaperPanel
            key="papers"
            call={call}
            actions={actions}
            onClose={() => setPapers(false)}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
