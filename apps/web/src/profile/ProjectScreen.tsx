"use client";

import { AnimatePresence } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { CallDetail, stateWord } from "./CallDetail";
import { DragToSend } from "./DragToSend";
import enter from "./Enter.module.css";
import styles from "./Instrument.module.css";
import { shortcutAllowed } from "./keys";
import { recentDays } from "./modelShared";
import { OpensTimeline } from "./OpensTimeline";
import { pictureMorph } from "./paths";
import { ProjectAsksSection } from "./ProjectAsksSection";
import bold from "./ProjectBold.module.css";
import { ProjectComposer } from "./ProjectComposer";
import { ProjectIncomingSection } from "./ProjectIncoming";
import { ProjectModelSection } from "./ProjectModelSection";
import { EditableText, LINE_MAX, NAME_MAX } from "./ProjectNaming";
import { ProjectParticipationSection } from "./ProjectParticipation";
import { projectSends } from "./projectSends";
import { ProjectStage } from "./ProjectStage";
import { usePublicPage } from "./PublicPageLink";
import { SendPanel } from "./SendPanel";
import { SharingMenu } from "./SharingMenu";
import { broughtWords, type ProjectRow, type TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Icon } from "@/components/ui/Icon";
import { Key } from "@/components/ui/Key";
import { OwnPicture } from "@/components/ui/OwnPicture";
import { cn } from "@/lib/utils";

/**
 * One project, held, and the one place it is edited: its public page reads
 * the same for everyone and only links here. The plate is the project: its
 * name and line, edited where they read, the one field that takes its
 * address or what it needs, how far it is let out beside the page that
 * reaches, the one move (share it) and the picture they see. Below it, its
 * asks, what came in and who took part, who it went to and who opened it,
 * and what it fits.
 */
export function ProjectScreen(props: {
  row: ProjectRow;
  model: TableModel;
  actions: ProfileActions;
}) {
  return props.row.coOwnerOf ? (
    <CoOwnedProject row={props.row} />
  ) : (
    <OwnProjectScreen {...props} />
  );
}

/**
 * A project someone else started and the person co-owns. What comes in and who
 * took part read as they do for its starter; sending, sharing and the picture
 * are the starter's Grid, so they do not appear.
 */
function CoOwnedProject({ row }: { row: ProjectRow }) {
  const { workProjectId, coOwnerOf } = row;
  return (
    <div className={styles["holder"]}>
      <article className={styles["held"]}>
        <header className={bold["head"]}>
          <div className={bold["title"]}>
            {row.domain ? (
              <span className={bold["domain"]}>{row.domain}</span>
            ) : null}
            <h1 className={bold["name"]}>{row.name}</h1>
            {row.line ? <p className={bold["line"]}>{row.line}</p> : null}
            <p className={bold["brought"]}>{row.next.text}</p>
          </div>
        </header>
        {workProjectId && coOwnerOf ? (
          <>
            <ProjectIncomingSection
              projectId={workProjectId}
              ownerId={coOwnerOf}
            />
            <ProjectParticipationSection
              projectId={workProjectId}
              ownerId={coOwnerOf}
              isPublic={row.sharing.level === "public"}
            />
          </>
        ) : null}
      </article>
    </div>
  );
}

function OwnProjectScreen({
  row,
  model,
  actions,
}: {
  row: ProjectRow;
  model: TableModel;
  actions: ProfileActions;
}) {
  const router = useRouter();
  // Who can see it and the page they see sit side by side: Public is the
  // project's page, opened once public pages are.
  const publicPage = usePublicPage();
  const pageHref =
    publicPage.href && row.workProjectId && row.sharing.level === "public"
      ? `${publicPage.href}/${encodeURIComponent(row.workProjectId)}`
      : null;
  const [sending, setSending] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [working, setWorking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [sendTo, setSendTo] = useState("");
  // Words written in the composer, open in the new-ask sheet until it closes.
  const [askDraft, setAskDraft] = useState<string | null>(null);
  // A saved draft empties the composer: it starts again, blank.
  const [composed, setComposed] = useState(0);
  // How many asks are open, once the asks section has read them.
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
                      irreversible: true,
                    }),
                  );
                }
              },
            }
          : {
              text: "Link copied. Anyone you hand it to can open it.",
              irreversible: true,
            },
      );
    } catch {
      say({
        text: "The link couldn’t be copied.",
        keep: true,
        irreversible: true,
      });
    } finally {
      setWorking(false);
    }
  }

  const keys = useRef({ copy, open: sending || sharing });
  useEffect(() => {
    keys.current = { copy, open: sending || sharing };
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
          router.push("/app");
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

  const opened = row.openers.length > 0 || row.waiting.length > 0;
  const sends = projectSends(row);
  // Your own words for it are edited in place; a teammate's are theirs.
  const repo = row.owner ? undefined : row.projectId;
  const asksFor = row.workProjectId && !row.owner ? row.workProjectId : null;
  async function copyTheirs(exchangeId: string) {
    try {
      const url = await actions.link(exchangeId);
      await navigator.clipboard.writeText(url);
      say({
        text: "Their link is copied. It opens for them as before.",
        irreversible: true,
      });
    } catch (failure) {
      say({
        text: "Their link couldn’t be copied. Try again.",
        keep: true,
        irreversible: true,
      });
      throw failure;
    }
  }
  const brought = broughtWords(row);
  const pictureField = (
    <input
      type="file"
      aria-label={row.picture ? "Change the picture" : "Add a picture"}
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
              say({
                text: "That’s the picture people will see.",
                irreversible: true,
              }),
            () =>
              say({
                text: "The picture didn’t go up. Use a PNG or JPEG under 10 MB.",
                keep: true,
                irreversible: true,
              }),
          )
          .finally(() => setUploading(false));
      }}
    />
  );

  return (
    <div className={styles["holder"]}>
      <article className={styles["held"]}>
        <header
          className={bold["head"]}
          data-picture={row.picture ? "" : undefined}
        >
          <div className={bold["title"]}>
            {row.domain ? (
              <span className={bold["domain"]}>{row.domain}</span>
            ) : null}
            {repo ? (
              <>
                <EditableText
                  as="h1"
                  className={bold["name"]}
                  value={row.name}
                  label="Edit name"
                  max={NAME_MAX}
                  onSave={(title) => actions.rename(repo, { title })}
                />
                <EditableText
                  as="p"
                  className={bold["line"]}
                  value={row.line ?? ""}
                  label="Edit its one line"
                  blank="Add one line about it"
                  max={LINE_MAX}
                  onSave={(description) =>
                    actions.rename(repo, { title: row.name, description })
                  }
                />
              </>
            ) : (
              <>
                <h1 className={bold["name"]}>{row.name}</h1>
                {row.line ? <p className={bold["line"]}>{row.line}</p> : null}
              </>
            )}
            {brought ? <p className={bold["brought"]}>{brought}</p> : null}
            {repo ? (
              <ProjectComposer
                key={composed}
                attach={(url) => actions.attachAddress(repo, url)}
                onAsk={asksFor ? setAskDraft : undefined}
              />
            ) : null}
            {row.product ? <ProjectStage product={row.product} /> : null}
            <div className={bold["act"]}>
              <Button variant="move" hint="↵" onClick={() => setSending(true)}>
                Send to someone
              </Button>
              {row.projectId && row.sharing.level ? (
                <button
                  type="button"
                  className={bold["tool"]}
                  aria-haspopup="dialog"
                  aria-expanded={sharing}
                  aria-label={`Who can see it: ${row.sharing.word}. Change`}
                  onClick={() => setSharing(true)}
                >
                  {row.sharing.level === "private" ? (
                    <Icon name="lock" size={14} />
                  ) : null}
                  {row.sharing.word}
                  <Icon name="chevronDown" size={14} />
                </button>
              ) : null}
              {pageHref ? (
                <a href={pageHref} className={bold["tool"]}>
                  <Icon name="out" size={14} />
                  See its page
                </a>
              ) : null}
              <button
                type="button"
                className={bold["tool"]}
                disabled={working}
                onClick={() => void copy()}
              >
                <Icon name="link" size={14} />
                {flash ? "Copied" : working ? "Copying" : "Copy link"}
                <Key>c</Key>
              </button>
              {row.liveUrl ? (
                <a
                  href={row.liveUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={bold["tool"]}
                >
                  <Icon name="external" size={14} />
                  Open the site
                </a>
              ) : null}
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
            {opened ? null : (
              <p className={bold["nobody"]}>
                Nobody has opened it yet. Send it, and you’ll see here who does.
              </p>
            )}
          </div>

          {row.picture ? (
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
              <div
                className={bold["picture"]}
                style={{ viewTransitionName: pictureMorph(row) }}
              >
                <OwnPicture
                  path={row.picture}
                  alt={`${row.name}, as its page shows it`}
                />
                <label className={bold["replace"]}>
                  {pictureField}
                  {uploading ? "Putting it up" : "Change picture"}
                </label>
              </div>
            </DragToSend>
          ) : (
            <label
              className={bold["addPicture"]}
              style={{ viewTransitionName: pictureMorph(row) }}
              data-busy={uploading ? "" : undefined}
            >
              {pictureField}
              <span className={bold["addIcon"]}>
                <Icon name="plus" size={18} />
              </span>
              <span>
                <b>{uploading ? "Putting it up" : "Add a picture"}</b>
                <span>
                  {row.domain
                    ? "Its site has none. People see it when you send it."
                    : "People see it when you send it."}
                </span>
              </span>
            </label>
          )}
        </header>

        {asksFor ? (
          <>
            <ProjectAsksSection
              projectId={asksFor}
              isPublic={row.sharing.level === "public"}
              draft={askDraft}
              onDraftSaved={() => setComposed((count) => count + 1)}
              onDraftClosed={() => setAskDraft(null)}
            />
            <ProjectIncomingSection projectId={asksFor} />
            <ProjectParticipationSection
              projectId={asksFor}
              isPublic={row.sharing.level === "public"}
            />
          </>
        ) : null}

        {opened ? (
          <div className={cn(bold["lower"], enter["staged"])}>
            <OpensTimeline
              openers={row.openers}
              sends={sends}
              days={opensWindow.length}
              nowMs={model.nowMs}
              onCopy={copyTheirs}
            />
          </div>
        ) : null}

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
                  href={fit.href}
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
          <div className={bold["foot"]}>
            <ConfirmButton
              label="Remove this project"
              confirm={`Remove ${row.name}`}
              keep="Keep it"
              busy={removing}
              onConfirm={() => {
                const id = row.projectId;
                if (!id) {
                  return;
                }
                setRemoving(true);
                actions.removeLink(id).then(
                  () => {
                    say({ text: `${row.name} removed.`, irreversible: true });
                    router.push("/app");
                  },
                  () => {
                    setRemoving(false);
                    say({
                      text: `Couldn’t remove ${row.name}. Try again.`,
                      keep: true,
                      irreversible: true,
                    });
                  },
                );
              }}
            />
          </div>
        ) : null}

        {sharing ? (
          <SharingMenu
            row={row}
            actions={actions}
            you={model.you}
            onClose={() => setSharing(false)}
          />
        ) : null}
      </article>
    </div>
  );
}
