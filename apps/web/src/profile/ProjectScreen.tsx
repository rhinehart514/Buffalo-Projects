"use client";

import { AnimatePresence } from "motion/react";
import { Link, useTransitionRouter } from "next-view-transitions";
import { useEffect, useRef, useState } from "react";

import { CallDetail, stateWord } from "./CallDetail";
import styles from "./Instrument.module.css";
import { shortcutAllowed } from "./keys";
import { plural, recentDays } from "./modelShared";
import {
  ConfirmButton,
  DayBars,
  Face,
  Icon,
  Key,
  Move,
  OwnPicture,
  Readout,
  Thumb,
  useSay,
} from "./parts";
import { jobHref, pictureMorph } from "./paths";
import { ProjectModelSection } from "./ProjectModelSection";
import { NamingForm } from "./ProjectNaming";
import { SendPanel } from "./SendPanel";
import { SharingMenu } from "./SharingMenu";
import { StageBlock } from "./StageParts";
import { broughtWords, type ProjectRow, type TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

const OPENERS_SHOWN = 4;

/** Where it was taken, in plain words: "Applied to 2 · at 3 events". */
/**
 * One project, held. The plate is the project: its name, how far it is let
 * out, the one move (share it), who opened it, the picture they see, what it
 * fits, every day it was opened, and where it went this week.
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
  const shown = row.openers.slice(0, OPENERS_SHOWN);
  const rest = row.openers.slice(OPENERS_SHOWN);
  const today = row.opensDaily.at(-1) ?? 0;
  const went = row.week.some((day) => day.label);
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

  return (
    <div className={styles["holder"]}>
      <article className={styles["held"]}>
        <div className={styles["heldTop"]}>
          <div className={styles["heldLead"]}>
            {row.domain ? (
              <span className={styles["mono"]} data-tone="quiet">
                {row.domain}
              </span>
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
              <div className={styles["naming"]}>
                <h1 className={styles["hero"]}>{row.name}</h1>
                {row.line ? <p className={styles["note"]}>{row.line}</p> : null}
                {row.projectId ? (
                  <button
                    type="button"
                    className={styles["textMove"]}
                    onClick={() => setNaming(true)}
                  >
                    Rename
                  </button>
                ) : null}
              </div>
            )}
            {row.product ? <StageBlock product={row.product} /> : null}
            <div className={styles["sharedCell"]}>
              <span className={styles["label"]}>Who can see</span>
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
              {broughtWords(row) ? (
                <span className={styles["label"]}>{broughtWords(row)}</span>
              ) : null}
            </div>
            <div className={styles["moves"]}>
              <span className={styles["ring"]}>
                <Move hint="↵" onClick={() => setSending(true)}>
                  Send to someone
                </Move>
              </span>
              {row.liveUrl ? (
                <a
                  href={row.liveUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={styles["quiet"]}
                >
                  <Icon name="external" />
                  Open the site
                </a>
              ) : null}
              <button
                type="button"
                className={styles["quiet"]}
                disabled={working}
                onClick={() => void copy()}
              >
                {flash ? "Copied" : working ? "Copying" : "Copy link"}
                <Key>c</Key>
              </button>
              {row.fits.length > 0 ? (
                <Link href="/app?view=jobs" className={styles["quiet"]}>
                  See {row.fits.length} {row.fits.length === 1 ? "fit" : "fits"}
                </Link>
              ) : null}
              <AnimatePresence>
                {sending ? (
                  <SendPanel
                    key="send"
                    rows={[row]}
                    known={model.people}
                    actions={actions}
                    onClose={() => setSending(false)}
                  />
                ) : null}
              </AnimatePresence>
            </div>
            {copied ? (
              <span className={`${styles["mono"]} ${styles["copied"]}`}>
                {copied}
              </span>
            ) : null}
            <section className={styles["section"]} aria-label="Opened it">
              <span className={styles["label"]}>Opened it</span>
              {row.openers.length === 0 && row.waiting.length === 0 ? (
                <p className={styles["muted"]}>Nobody yet.</p>
              ) : (
                <div className={styles["openers"]}>
                  {shown.map((opener) => (
                    <div key={opener.person.name} className={styles["opener"]}>
                      <Face
                        person={opener.person}
                        size={28}
                        ring={opener.fresh}
                      />
                      <span>
                        <b>{opener.person.name}</b>
                        <span data-tone={opener.fresh ? "yours" : undefined}>
                          {opener.opens} {plural(opener.opens, "open")} ·{" "}
                          {opener.last}
                        </span>
                      </span>
                    </div>
                  ))}
                  {row.waiting.slice(0, 3).map((person) => (
                    <div
                      key={person.name}
                      className={styles["opener"]}
                      data-waiting="true"
                    >
                      <Face person={person} size={28} />
                      <span>
                        <b>{person.name}</b>
                        <span>not yet</span>
                      </span>
                    </div>
                  ))}
                  {rest.length > 0 ? (
                    <div className={styles["opener"]}>
                      <span className={styles["face"]} data-size="28">
                        <span className={styles["mono10"]}>+{rest.length}</span>
                      </span>
                      <span>
                        <b>{rest.length} more</b>
                        <span>
                          {rest.reduce((sum, opener) => sum + opener.opens, 0)}{" "}
                          opens
                        </span>
                      </span>
                    </div>
                  ) : null}
                </div>
              )}
            </section>
          </div>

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
        </div>

        {row.projectId && !row.owner ? <ProjectModelSection row={row} /> : null}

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
                how public buyers can buy {row.name}, and the papers you hold
              </span>
            </div>
            <div className={styles["heldRows"]}>
              {selling.map((call) => (
                <div key={call.id} className={styles["heldRule"]}>
                  <div className={styles["heldRow"]}>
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
                    </span>
                  </div>
                  <CallDetail
                    call={call}
                    model={model}
                    actions={actions}
                    facts={false}
                  />
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <section className={styles["section"]} data-gap="tight">
          <div className={styles["opensHead"]}>
            <div>
              <Readout
                value={row.opensDaily.reduce((sum, count) => sum + count, 0)}
                unit={plural(
                  row.opensDaily.reduce((sum, count) => sum + count, 0),
                  "open",
                )}
              />
              <Readout
                value={opensWindow.length}
                unit={plural(opensWindow.length, "day")}
                small
              />
            </div>
            <Readout value={today} unit="opened today" small />
          </div>
          <DayBars days={opensWindow} nowMs={model.nowMs} />
        </section>

        {went ? (
          <section className={styles["section"]} data-gap="loose">
            <div className={styles["sectionHead"]}>
              <span className={styles["label"]}>Where it went</span>
              <span className={styles["label"]}>last 7 days</span>
            </div>
            <div className={styles["week"]}>
              {row.week.map((day) => (
                <div
                  key={day.day}
                  className={styles["weekDay"]}
                  data-today={day.today}
                >
                  <div>
                    {day.people.map((person) => (
                      <Face
                        key={person.name}
                        person={person}
                        size={28}
                        ring={day.today}
                      />
                    ))}
                  </div>
                  <div>
                    <span
                      data-tone={day.today && day.label ? "yours" : undefined}
                    >
                      {day.label || "\u00a0"}
                    </span>
                    <span className={styles["label"]}>{day.day}</span>
                  </div>
                </div>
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
