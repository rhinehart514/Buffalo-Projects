"use client";

import Link from "next/link";
import { useState } from "react";

import type { MyWaitlistView } from "../contracts";

import local from "./MakingAnswer.module.css";
import { MakingSheet, problemFrom, type SaveMaking } from "./MakingSheet";

import { Button } from "@/components/ui/Button";

/** Whether the person has said anything at all about what they're making. */
export function hasAnswered(entry: MyWaitlistView): boolean {
  return Boolean(
    entry.makingLink ||
    entry.makingSentence ||
    entry.startingFresh ||
    entry.organization,
  );
}

/** A link as a person would read it: the host and path, no scheme. */
export function shownLink(link: string): string {
  return link.replace(/^https?:\/\//iu, "").replace(/\/$/u, "");
}

/**
 * The one question after joining, as a plate on the page: asked when it has
 * no answer, and read back (with a way to change it) once it has one. The
 * answer itself is written on the sheet.
 */
export function MakingAnswer({
  entry,
  save,
  onSaved,
}: {
  entry: MyWaitlistView;
  save: SaveMaking;
  onSaved: (entry: MyWaitlistView | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [working, setWorking] = useState<string | undefined>();
  const [problem, setProblem] = useState<string | null>(null);
  const answered = hasAnswered(entry);

  async function startFresh() {
    setWorking("Saving");
    setProblem(null);
    try {
      onSaved(
        await save({
          link: null,
          sentence: null,
          startingFresh: true,
          organization: entry.organization,
        }),
      );
    } catch (error) {
      setProblem(problemFrom(error instanceof Error ? error : null));
    } finally {
      setWorking(undefined);
    }
  }

  return (
    <section className={local["plate"]} aria-labelledby="making-title">
      {answered ? (
        <>
          <h2 id="making-title" className={local["title"]}>
            What you’re making
          </h2>
          <div className={local["said"]}>
            {entry.makingLink ? (
              <a
                className={local["link"]}
                href={entry.makingLink}
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                {shownLink(entry.makingLink)}
              </a>
            ) : null}
            {entry.makingSentence ? (
              <p className={local["sentenceSaid"]}>{entry.makingSentence}</p>
            ) : null}
            {entry.startingFresh ? (
              <p className={local["sentenceSaid"]}>
                Nothing yet. You want to start.{" "}
                <Link href="/start" className={local["inline"]}>
                  Find something to start from
                </Link>
              </p>
            ) : null}
            {entry.organization ? (
              <p className={local["with"]}>With {entry.organization}</p>
            ) : null}
          </div>
          <div className={local["moves"]}>
            <Button
              variant="move-quiet"
              size="sm"
              onClick={() => setOpen(true)}
            >
              Change your answer
            </Button>
          </div>
        </>
      ) : (
        <>
          <h2 id="making-title" className={local["title"]}>
            What are you making?
          </h2>
          <p className={local["lede"]}>
            A link or a sentence is enough. It’s optional, and you can change it
            later.
          </p>
          <div className={local["moves"]}>
            <Button
              variant="move"
              disabled={Boolean(working)}
              onClick={() => setOpen(true)}
            >
              Tell us what you’re making
            </Button>
            <Button
              variant="move-quiet"
              working={working}
              onClick={() => void startFresh()}
            >
              Nothing yet. I want to start.
            </Button>
          </div>
        </>
      )}
      {problem ? (
        <p className={local["problem"]} role="alert">
          {problem}
        </p>
      ) : null}
      {open ? (
        <MakingSheet
          entry={entry}
          save={save}
          onSaved={(saved) => {
            setOpen(false);
            onSaved(saved);
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </section>
  );
}
