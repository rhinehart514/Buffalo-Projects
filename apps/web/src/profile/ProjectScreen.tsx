"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { CallDetail, stateWord } from "./CallDetail";
import { CommitStrip, hasCommits } from "./CommitStrip";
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
import { Reply } from "./Reply";
import { LevelMenu, SharePopover } from "./SharePopover";
import { broughtWords, type ProjectRow, type TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { Link } from "@/components/common/Link";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { Icon } from "@/components/ui/Icon";
import { Thumb } from "@/components/ui/Thumb";

/**
 * One project, held, and the one place it is edited: its public page reads
 * the same for everyone and only links here. The head is the project: its
 * picture as a small tile (its page's picture, else its site's mark, else
 * its letter; hovering it offers a picture of the owner's own), its name and line edited where they read, who can
 * see it and the one move, Share. Under it, one line for where it is, the
 * one field that takes its address or what it needs, then compact sections:
 * its asks, what came in, who took part, who opened it, and what it fits.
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
      <article className={bold["page"]}>
        <div className={bold["main"]}>
          <header className={bold["head"]}>
            <span className={bold["thumb"]} data-still="">
              <Thumb
                name={row.name}
                picture={row.picture}
                mark={row.icon}
                size="tile"
              />
            </span>
            <div className={bold["title"]}>
              <h1 className={bold["name"]} title={row.name}>
                {row.name}
              </h1>
              {row.line ? <p className={bold["line"]}>{row.line}</p> : null}
              <p className={bold["brought"]}>{row.next.text}</p>
            </div>
          </header>
          {row.product ? <ProjectStage product={row.product} /> : null}
          {workProjectId && coOwnerOf ? (
            <>
              <ProjectIncomingSection
                projectId={workProjectId}
                ownerId={coOwnerOf}
              />
              <ProjectParticipationSection
                projectId={workProjectId}
                ownerId={coOwnerOf}
              />
            </>
          ) : null}
        </div>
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
  // Public is the project's page, opened once public pages are.
  const publicPage = usePublicPage();
  const pageHref =
    publicPage.href && row.workProjectId && row.sharing.level === "public"
      ? `${publicPage.href}/${encodeURIComponent(row.workProjectId)}`
      : null;
  const [sharing, setSharing] = useState(false);
  const [copying, setCopying] = useState<"idle" | "working" | "copied">("idle");
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [asked, setAsked] = useState(false);
  // Words written in the composer, open in the new-ask sheet until it closes.
  const [askDraft, setAskDraft] = useState<string | null>(null);
  // A saved draft empties the composer: it starts again, blank.
  const [composed, setComposed] = useState(0);
  // "Copied" is a moment: the move goes back to "Copy link" after it.
  useEffect(() => {
    if (copying !== "copied") {
      return undefined;
    }
    const timer = window.setTimeout(() => setCopying("idle"), 1500);
    return () => window.clearTimeout(timer);
  }, [copying]);

  async function copy() {
    setCopying("working");
    // A link anyone can open widens a private or team project; Undo narrows it again.
    const was = row.sharing;
    const widened = was.level === "private" || was.level === "team";
    try {
      const url = await actions.copyLink(row);
      await navigator.clipboard.writeText(url);
      setCopying("copied");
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
      setCopying("idle");
      say({
        text: "The link couldn’t be copied.",
        keep: true,
        irreversible: true,
      });
    }
  }

  const shareable = Boolean(row.projectId && row.sharing.level);
  const keys = useRef({ copy, open: sharing || asked, shareable });
  useEffect(() => {
    keys.current = { copy, open: sharing || asked, shareable };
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
        // Escape closes what is open. With nothing open it goes back to the
        // list, but only where the list is a page of its own: beside the list,
        // /app would open this same project again.
        if (keys.current.open) {
          setSharing(false);
        } else if (
          shortcutAllowed(event) &&
          !window.matchMedia("(min-width: 1024px)").matches
        ) {
          router.push("/app");
        }
      } else if (!shortcutAllowed(event)) {
        // A key on a focused control is that control's: Enter on a link follows it.
        return;
      } else if (
        (event.key === "s" || event.key === "Enter") &&
        keys.current.shareable
      ) {
        event.preventDefault();
        setSharing(true);
      } else if (event.key === "c" && keys.current.shareable) {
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
  const removable = Boolean(row.linked && row.projectId);

  function remove() {
    const id = row.projectId;
    if (!id) {
      return;
    }
    setRemoving(true);
    actions.removeLink(id).then(
      () => {
        setAsked(false);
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
  }

  return (
    <div className={styles["holder"]}>
      <article className={bold["page"]}>
        <div className={bold["main"]}>
          <header className={bold["head"]}>
            <label
              className={bold["thumb"]}
              style={{ viewTransitionName: pictureMorph(row) }}
              data-busy={uploading ? "" : undefined}
            >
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
              <Thumb
                name={row.name}
                picture={row.picture}
                mark={row.icon}
                size="tile"
              />
              {/* The picture is the project's; changing it is a quiet hover. */}
              <span className={bold["thumbEdit"]} aria-hidden>
                <Icon name="plus" size={16} />
              </span>
            </label>

            <div className={bold["title"]}>
              {repo ? (
                <>
                  <EditableText
                    as="h1"
                    oneLine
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
                  <h1 className={bold["name"]} title={row.name}>
                    {row.name}
                  </h1>
                  {row.line ? <p className={bold["line"]}>{row.line}</p> : null}
                </>
              )}
              {row.domain && row.liveUrl ? (
                // The address its Stage reads, where the owner can see it.
                <a
                  className={bold["domain"]}
                  href={row.liveUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {row.domain}
                </a>
              ) : null}
              {brought ? <p className={bold["brought"]}>{brought}</p> : null}
            </div>

            <div className={bold["actions"]}>
              <LevelMenu row={row} actions={actions} />
              <SharePopover
                row={row}
                actions={actions}
                you={model.you}
                known={model.people}
                open={sharing}
                onOpenChange={setSharing}
                copying={copying}
                onCopy={() => void copy()}
              />
              {pageHref || row.liveUrl || removable ? (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label="More for this project"
                      />
                    }
                  >
                    ···
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {pageHref ? (
                      <DropdownMenuItem render={<a href={pageHref} />}>
                        <Icon name="out" size={14} />
                        See its page
                      </DropdownMenuItem>
                    ) : null}
                    {row.liveUrl ? (
                      <DropdownMenuItem
                        render={
                          <a
                            href={row.liveUrl}
                            target="_blank"
                            rel="noreferrer"
                          />
                        }
                      >
                        <Icon name="external" size={14} />
                        Open the site
                      </DropdownMenuItem>
                    ) : null}
                    {removable ? (
                      <DropdownMenuItem
                        destructive
                        onClick={() => setAsked(true)}
                      >
                        Remove project
                      </DropdownMenuItem>
                    ) : null}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </div>
          </header>

          {row.product ? (
            <ProjectStage
              product={row.product}
              activity={
                hasCommits(row.commitsDaily) ? (
                  <CommitStrip days={row.commitsDaily} nowMs={model.nowMs} />
                ) : null
              }
            />
          ) : null}
          {repo ? (
            <ProjectComposer
              key={composed}
              attach={(url) => actions.attachAddress(repo, url)}
              onAsk={asksFor ? setAskDraft : undefined}
            />
          ) : null}

          {row.next.question ? (
            <section className={bold["section"]} aria-label="Needs you">
              <div className={bold["sectionHead"]}>
                <h2 className={bold["sectionLabel"]}>Needs you</h2>
              </div>
              <p className={bold["needs"]}>{row.next.text}</p>
              <Reply
                key={row.next.question.id}
                question={row.next.question}
                onAnswer={actions.answer}
              />
            </section>
          ) : null}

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
              <ProjectParticipationSection projectId={asksFor} />
            </>
          ) : null}

          {row.projectId && !row.owner ? (
            <ProjectModelSection row={row} />
          ) : null}
        </div>

        <div className={bold["side"]}>
          {shareable || sends.length > 0 || row.openers.length > 0 ? (
            <OpensTimeline
              openers={row.openers}
              sends={sends}
              days={opensWindow.length}
              nowMs={model.nowMs}
              closed={row.sharing.level === "private"}
              onCopy={copyTheirs}
            />
          ) : null}

          {row.fits.length > 0 ? (
            <section className={bold["section"]} aria-label="Jobs it fits">
              <div className={bold["sectionHead"]}>
                <h2 className={bold["sectionLabel"]}>Jobs it fits</h2>
                <span className={bold["sectionCount"]}>
                  {Math.min(row.fits.length, 5)}
                </span>
              </div>
              <ul className={bold["rows"]}>
                {row.fits.slice(0, 5).map((fit) => (
                  <li key={fit.id}>
                    <Link href={fit.href} className={bold["row"]}>
                      <span className={bold["rowName"]}>{fit.name}</span>
                      <span className={bold["rowMeta"]}>{fit.from}</span>
                      {fit.score ? (
                        <span className={bold["rowStatus"]}>
                          meets {fit.score.met} of {fit.score.of}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {selling.length > 0 ? (
            <section
              id="selling"
              className={bold["section"]}
              aria-label="Selling to government"
            >
              <div className={bold["sectionHead"]}>
                <h2 className={bold["sectionLabel"]}>Selling to government</h2>
                <span className={bold["sectionCount"]}>
                  {sellingReady} of {selling.length} ready
                </span>
              </div>
              <ul className={bold["rows"]}>
                {selling.map((call) => (
                  <li key={call.id}>
                    <details className={bold["rule"]}>
                      <summary className={bold["row"]}>
                        <span className={bold["rowName"]}>{call.name}</span>
                        <span className={bold["rowMeta"]}>
                          {call.from.split(" · ")[0]}
                        </span>
                        <span
                          className={bold["rowStatus"]}
                          data-tone={call.state.tone}
                        >
                          {stateWord(call.state.word)}
                        </span>
                        <Icon name="chevronDown" size={14} />
                      </summary>
                      <CallDetail
                        call={call}
                        model={model}
                        actions={actions}
                        facts={false}
                      />
                    </details>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        {/* Removing drops the project and what it gathered, so it is asked twice. */}
        <ConfirmDialog
          open={asked}
          onOpenChange={(open) => {
            if (!removing) {
              setAsked(open);
            }
          }}
          title="Remove this project?"
          description="What it gathered goes with it."
          confirmLabel="Remove it"
          cancelLabel="Keep it"
          destructive
          loading={removing}
          onConfirm={remove}
        />
      </article>
    </div>
  );
}
