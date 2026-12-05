"use client";

import { AnimatePresence } from "motion/react";
import { useState } from "react";

import { ChromeMenu } from "./chrome/ChromeMenu";
import styles from "./Instrument.module.css";
import { PaperPanel } from "./PaperPanel";
import type { CallRow, TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { Link } from "@/components/common/Link";
import { say } from "@/components/patterns/Say/say";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";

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
  // The choice shows at once, while it saves, rather than a grey button.
  const [picked, setPicked] = useState<string | null>(null);
  const [noting, setNoting] = useState(false);
  const [papers, setPapers] = useState(false);
  // Going is a note for you: the host of an outside event is never told, so
  // there is no project to bring to it.
  const goingWord = "Going";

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
        irreversible: true,
      });
    const putBack = (back: () => Promise<void>) => () => {
      back().catch(() =>
        say({
          text: `Couldn’t put ${bring.event} back. Try again.`,
          keep: true,
          irreversible: true,
        }),
      );
    };
    setNoting(true);
    setPicked(choice === "out" ? "Not going" : "Going");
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
    <div className={cn(styles["laneDetail"], styles["swap"])}>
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
                    say({
                      text: `Noted for you. ${apply.employer} isn’t told.`,
                      irreversible: true,
                    }),
                  () =>
                    say({
                      text: `Couldn’t mark ${apply.role} applied. Try again.`,
                      keep: true,
                      irreversible: true,
                    }),
                )
                .finally(() => setNoting(false));
            }}
          >
            {noting ? "Noting" : "I applied"}
          </button>
        ) : null}
        {call.bring && !call.going ? (
          // One press. It is kept on your week, and sent to no one.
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
                            irreversible: true,
                          }),
                        );
                      },
                    }),
                  () =>
                    say({
                      text: `Couldn’t save that for ${bring.event}. Try again.`,
                      keep: true,
                      irreversible: true,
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
              {
                id: "none",
                label: "Going",
                checked: Boolean(call.going),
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
