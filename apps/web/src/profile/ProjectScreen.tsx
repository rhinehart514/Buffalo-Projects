"use client";

import { AnimatePresence } from "motion/react";
import { Link, useTransitionRouter } from "next-view-transitions";
import { useEffect, useRef, useState } from "react";

import { CallDetail, stateWord } from "./CallDetail";
import { DragToSend } from "./DragToSend";
import styles from "./Instrument.module.css";
import { shortcutAllowed } from "./keys";
import { recentDays } from "./modelShared";
import { OpensTimeline } from "./OpensTimeline";
import {
  ConfirmButton,
  Icon,
  Key,
  Move,
  OwnPicture,
  Thumb,
  useSay,
} from "./parts";
import { jobHref, pictureMorph } from "./paths";
import bold from "./ProjectBold.module.css";
import { ProjectModelSection } from "./ProjectModelSection";
import { NamingForm } from "./ProjectNaming";
import { SendPanel } from "./SendPanel";
import { SharingMenu } from "./SharingMenu";
import { StagePath } from "./StageParts";
import { broughtWords, type ProjectRow, type TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

/** Where it was taken, in plain words: "Applied to 2 · at 3 events". */
/**
 * One project, held. The plate is the project: its name, how far it is let
 * out, the one move (share it), who opened it, the picture they see, what it
 * fits, every day it was opened.
 */
export function ProjectScreen({
  row,
  model,
  actions,
}: {
  row: ProjectRow;
  model: TableModel;
  actions: ProfileActions;
}) {
  const router = useTransitionRouter();
  const say = useSay();
  const [sending, setSending] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [naming, setNaming] = useState(false);
  const [sendTo, setSendTo] = useState("");
  // Who it can go to by hand: people you know who don't have it yet.
  const sendable = model.people.filter(
    (person) =>
      !row.people.some((has) => has.name === person.name) &&
      !row.waiting.some((has) => has.name === person.name),
  );
  // "Copied" is a moment: the button goes back to "Copy link" after it.
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (!flash) {
      return undefined;
    }
    const timer = window.setTimeout(() => setFlash(false), 1500);
    return () => window.clearTimeout(timer);
  }, [flash]);

  async function copy() {
    setWorking(true);
    // A link anyone can open widens a private or team project; Undo narrows it again.
    const was = row.sharing;
    const widened = was.level === "private" || was.level === "team";
    try {
      const url = await actions.copyLink(row);
      setCopied(url);
      setFlash(true);
      await navigator.clipboard.writeText(url);
      say(
        widened && was.level && row.projectId
          ? {
              text: "Link copied. Anyone with it can open this now.",
              undo: () => {
                if (row.projectId && was.level) {
                  actions.share(row.projectId, was.level, was.named).catch(() =>
                    say({
                      text: "Couldn’t restore who could see it. It stays as it is now.",
                      keep: true,
                    }),
                  );
                }
              },
            }
          : { text: "Link copied. Anyone you hand it to can open it." },
      );
    } catch {
      say({ text: "The link couldn’t be copied.", keep: true });
    } finally {
      setWorking(false);
    }
  }

  const keys = useRef({ copy, open: sending || sharing || naming });
  useEffect(() => {
    keys.current = { copy, open: sending || sharing || naming };
  });
  // Looking at the project is what marks its news as seen.
  const unseen = row.unseen.join(" ");
  const { seen } = actions;
  // Said once per exchange: a re-run of the effect (StrictMode, or actions
  // changing identity) must not post the same look twice.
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
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        // Escape closes what is open, and with nothing open goes back.
        if (keys.current.open) {
          setSending(false);
          setSharing(false);
        } else if (shortcutAllowed(event)) {
          router.push("/app?view=projects");
        }
      } else if (!shortcutAllowed(event)) {
        // A key on a focused control is that control's: Enter on a link follows it.
        return;
      } else if (event.key === "s" || event.key === "Enter") {
        event.preventDefault();
        setSending(true);
      } else if (event.key === "c") {
        void keys.current.copy();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const opensWindow = recentDays(row.opensDaily);
  // Public buyers' rules are about selling what you made: they sit on your own
  // projects, not on a teammate's.
  const selling =
    row.projectId && !row.owner
      ? model.calls.filter((call) => call.kind === "rule")
      : [];
  const sellingReady = selling.filter(
    (call) => call.state.tone === "good",
  ).length;

  return (
    <div className={styles["holder"]}>
      <article className={styles["held"]}>
        <header className={bold["head"]}>
          <DragToSend
            name={row.name}
            picture={row.picture}
            mark={row.icon}
            people={sendable}
            onDrop={(person) => {
              setSendTo(person.name);
              setSending(true);
            }}
          >
            <div className={styles["sees"]}>
              <div
                className={styles["shot"]}
                style={{ viewTransitionName: pictureMorph(row) }}
              >
                <div style={{ position: "relative" }}>
                  <Thumb name={row.name} mark={row.icon} size="tile" />
                  <span className={styles["label"]}>
                    {row.picture
                      ? // Holds the line steady while the picture comes.
                        " "
                      : row.domain
                        ? "its page names no picture of itself"
                        : "it has no live page yet"}
                  </span>
                  {row.picture ? (
                    <OwnPicture
                      path={row.picture}
                      alt={`${row.name}, as its page shows it`}
                    />
                  ) : null}
                </div>
              </div>
              <label className={styles["replace"]}>
                <input
                  type="file"
                  aria-label={
                    row.picture ? "Change the picture" : "Add a picture"
                  }
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploading}
                  onChange={(event) => {
                    const [file] = event.target.files ?? [];
                    event.target.value = "";
                    if (!file) {
                      return;
                    }
                    setUploading(true);
                    actions
                      .setPicture(row, file)
                      .then(
                        () =>
                          say({ text: "That’s the picture people will see." }),
                        () =>
                          say({
                            text: "The picture didn’t go up. Use a PNG or JPEG under 10 MB.",
                            keep: true,
                          }),
                      )
                      .finally(() => setUploading(false));
                  }}
                />
                {uploading
                  ? "Putting it up"
                  : row.picture
                    ? "Change picture"
                    : "Add a picture"}
              </label>
            </div>
          </DragToSend>

          <div className={bold["title"]}>
            {row.domain ? (
              <span className={bold["domain"]}>{row.domain}</span>
            ) : null}
            {naming && row.projectId ? (
              <NamingForm
                projectId={row.projectId}
                name={row.name}
                line={row.line}
                actions={actions}
                onDone={() => setNaming(false)}
              />
            ) : (
              <h1 className={bold["name"]}>{row.name}</h1>
            )}
            {row.product ? (
              <div className={bold["stage"]}>
                <StagePath product={row.product} />
              </div>
            ) : null}
            {row.line && !naming ? (
              <p className={bold["line"]}>{row.line}</p>
            ) : null}
            <div className={bold["act"]}>
              <span className={styles["ring"]}>
                <Move hint="↵" onClick={() => setSending(true)}>
                  Send to someone
                </Move>
              </span>
              <span className={bold["sharing"]}>
                <button
                  type="button"
                  className={styles["textMove"]}
                  aria-haspopup="dialog"
                  aria-expanded={sharing}
                  aria-label={`Sharing: ${row.sharing.word}. Change`}
                  onClick={() => setSharing((open) => !open)}
                >
                  <span
                    className={styles["stateWord"]}
                    data-tone={row.sharing.tone}
                  >
                    {row.sharing.word}
                  </span>
                  <Icon name="chevronDown" size={14} />
                </button>
                <AnimatePresence>
                  {sharing ? (
                    <SharingMenu
                      key="menu"
                      row={row}
                      actions={actions}
                      you={model.you}
                      onClose={() => setSharing(false)}
                    />
                  ) : null}
                </AnimatePresence>
              </span>
              <AnimatePresence>
                {sending ? (
                  <SendPanel
                    key="send"
                    rows={[row]}
                    known={model.people}
                    to={sendTo}
                    actions={actions}
                    onClose={() => {
                      setSending(false);
                      setSendTo("");
                    }}
                  />
                ) : null}
              </AnimatePresence>
            </div>
            <div className={bold["more"]}>
              <button
                type="button"
                className={styles["textMove"]}
                disabled={working}
                onClick={() => void copy()}
              >
                {flash ? "Copied" : working ? "Copying" : "Copy link"}
                <Key>c</Key>
              </button>
              {row.liveUrl ? (
                <a
                  href={row.liveUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={styles["textMove"]}
                >
                  Open the site
                  <Icon name="external" size={14} />
                </a>
              ) : null}
              {row.fits.length > 0 ? (
                <Link href="/app?view=jobs" className={styles["textMove"]}>
                  {row.fits.length}{" "}
                  {row.fits.length === 1 ? "job fits" : "jobs fit"}
                </Link>
              ) : null}
              {row.projectId && !naming ? (
                <button
                  type="button"
                  className={styles["textMove"]}
                  onClick={() => setNaming(true)}
                >
                  Rename
                </button>
              ) : null}
              {broughtWords(row) ? <span>{broughtWords(row)}</span> : null}
            </div>
            {copied ? (
              <span className={`${styles["mono"]} ${styles["copied"]}`}>
                {copied}
              </span>
            ) : null}
          </div>
        </header>

        {row.projectId && !row.owner ? <ProjectModelSection row={row} /> : null}

        <OpensTimeline
          openers={row.openers}
          waiting={row.waiting}
          days={opensWindow.length}
          nowMs={model.nowMs}
        />

        {row.fits.length > 0 ? (
          <section className={styles["section"]} aria-label="Jobs it fits">
            <div className={styles["sectionHead"]}>
              <span className={styles["label"]}>Jobs it fits</span>
              <span className={styles["label"]}>
                matched by name and by the skills your work shows
              </span>
            </div>
            <div className={styles["heldRows"]}>
              {row.fits.slice(0, 5).map((fit) => (
                <Link
                  key={fit.id}
                  href={jobHref(fit.id)}
                  className={styles["heldRow"]}
                >
                  <span>
                    <span className={styles["heldRowName"]}>{fit.name}</span>{" "}
                    <span className={styles["label"]}>{fit.from}</span>
                  </span>
                  {fit.score ? (
                    <span className={styles["heldRowWord"]}>
                      meets {fit.score.met} of {fit.score.of}
                    </span>
                  ) : null}
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {selling.length > 0 ? (
          <section
            id="selling"
            className={styles["section"]}
            aria-label="Selling to government"
          >
            <div className={styles["sectionHead"]}>
              <span className={styles["label"]}>Selling to government</span>
              <span className={styles["label"]}>
                {sellingReady} of {selling.length} ready
              </span>
            </div>
            <div className={styles["heldRows"]}>
              {selling.map((call) => (
                <details key={call.id} className={styles["heldRule"]}>
                  <summary className={styles["heldRow"]}>
                    <span>
                      <span className={styles["heldRowName"]}>{call.name}</span>{" "}
                      <span className={styles["label"]}>
                        {call.from.split(" · ")[0]}
                      </span>
                    </span>
                    <span
                      className={styles["heldRowWord"]}
                      data-tone={call.state.tone}
                    >
                      {stateWord(call.state.word)}
                      <Icon name="chevronDown" size={14} />
                    </span>
                  </summary>
                  <CallDetail
                    call={call}
                    model={model}
                    actions={actions}
                    facts={false}
                  />
                </details>
              ))}
            </div>
          </section>
        ) : null}

        {row.linked && row.projectId ? (
          // Removing drops the project and what it gathered, so it is asked twice.
          <span className={styles["removeMove"]}>
            <ConfirmButton
              label="Remove this project"
              confirm={`Remove ${row.name}`}
              keep="Keep it"
              size="regular"
              busy={removing}
              onConfirm={() => {
                const id = row.projectId;
                if (!id) {
                  return;
                }
                setRemoving(true);
                actions.removeLink(id).then(
                  () => {
                    say({ text: `${row.name} removed.` });
                    router.push("/app?view=projects");
                  },
                  () => {
                    setRemoving(false);
                    say({
                      text: `Couldn’t remove ${row.name}. Try again.`,
                      keep: true,
                    });
                  },
                );
              }}
            />
          </span>
        ) : null}
      </article>
    </div>
  );
}
