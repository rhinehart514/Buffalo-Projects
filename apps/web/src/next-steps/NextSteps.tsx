"use client";
import { Link } from "next-view-transitions";
import { useEffect, useRef, useState } from "react";

import { nextStepsRequest } from "./client";
import type { Intention, SavedOpportunity } from "./contracts";
import styles from "./NextSteps.module.css";
import { useNextSteps } from "./useNextSteps";

import { Button } from "@/components/ui/Button";
import { ArrowRight, ArrowUpRight, Bookmark, Lock } from "@/icons";

export interface ProjectChoice {
  id: string;
  title: string;
  privacy?: string;
}
function ProjectSelect({
  projects,
  value,
  onChange,
  id,
  disabled = false,
}: {
  projects: ProjectChoice[];
  value: string | null;
  onChange: (value: string | null) => void;
  id: string;
  disabled?: boolean;
}) {
  const choices = projects.filter((p) => p.privacy !== "encrypted");
  return (
    <select
      id={id}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
      disabled={disabled}
    >
      <option value="">Just for me</option>
      {value && !choices.some((p) => p.id === value) && (
        <option value={value}>Project unavailable · choose another</option>
      )}
      {choices.map((p) => (
        <option key={p.id} value={p.id}>
          {p.title}
        </option>
      ))}
    </select>
  );
}
function IntentionEditor({
  intention,
  projects,
  initialProjectId,
}: {
  intention: Intention;
  projects: ProjectChoice[];
  initialProjectId?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(intention.text);
  const [projectId, setProjectId] = useState<string | null>(
    intention.projectId ?? initialProjectId ?? null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (editing) {
      input.current?.focus();
    }
  }, [editing]);
  const close = () => {
    setEditing(false);
    window.requestAnimationFrame(() => trigger.current?.focus());
  };
  return (
    <section
      className={styles["intention"]}
      aria-labelledby="direction-heading"
    >
      <div className={styles["sectionLabel"]}>
        <span>Your direction</span>
        <span>
          <Lock size={14} aria-hidden /> Only you
        </span>
      </div>
      {editing ? (
        <form
          onSubmit={(e) => {
            void (async () => {
              e.preventDefault();
              setBusy(true);
              setError("");
              try {
                await nextStepsRequest({
                  action: "intention",
                  text,
                  projectId,
                });
                setSaved(true);
                close();
              } catch (err) {
                setError(
                  err instanceof Error
                    ? err.message
                    : "Could not save. Try again.",
                );
              } finally {
                setBusy(false);
              }
            })();
          }}
        >
          <label id="direction-heading" htmlFor="direction">
            What are you trying to do next?
          </label>
          <textarea
            id="direction"
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={320}
            rows={3}
            disabled={busy}
            placeholder="I want to find a space for a neighborhood workshop."
          />
          <div className={styles["suggestions"]}>
            {[
              "Find paid work",
              "Get feedback on my work",
              "Find people to build with",
            ].map((value) => (
              <Button
                key={value}
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setText(value);
                  input.current?.focus();
                }}
              >
                {value}
              </Button>
            ))}
          </div>
          <div className={styles["editorFoot"]}>
            <div className={styles["field"]}>
              <label htmlFor="direction-project">For you or a project</label>
              <ProjectSelect
                id="direction-project"
                projects={projects}
                value={projectId}
                onChange={setProjectId}
                disabled={busy}
              />
            </div>
            <div className={styles["actions"]}>
              <Button variant="ghost" disabled={busy} onClick={close}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy
                  ? "Saving…"
                  : text.trim()
                    ? "Save direction"
                    : "Clear direction"}
              </Button>
            </div>
          </div>
          {error && <p role="alert">{error}</p>}
        </form>
      ) : (
        <>
          <h2 id="direction-heading">
            {intention.text || "What are you trying\nto do next?"}
          </h2>
          <div className={styles["editorFoot"]}>
            <p>
              {intention.projectId
                ? `For ${projects.find((p) => p.id === intention.projectId)?.title ?? "your project"}`
                : "A job, a useful conversation, a project you want to move forward."}
            </p>
            <Button
              ref={trigger}
              variant="secondary"
              onClick={() => {
                setText(intention.text);
                setProjectId(intention.projectId ?? initialProjectId ?? null);
                setSaved(false);
                setEditing(true);
              }}
            >
              {intention.text ? "Edit direction" : "Put it into words"}
              <ArrowRight size={16} aria-hidden />
            </Button>
          </div>
          {saved && <p role="status">Direction saved</p>}
        </>
      )}
    </section>
  );
}
function SavedDetail({
  item,
  projects,
  onBack,
}: {
  item: SavedOpportunity;
  projects: ProjectChoice[];
  onBack: () => void;
}) {
  const [note, setNote] = useState(item.note);
  const [projectId, setProjectId] = useState(item.projectId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const dirty = note !== item.note || projectId !== item.projectId;
  return (
    <article className={styles["detail"]}>
      <div className={styles["sectionLabel"]}>
        <span>
          {item.kind === "job"
            ? "Hiring organization"
            : item.kind === "event"
              ? "Event"
              : "Place"}{" "}
          · Saved{" "}
          {new Date(item.savedAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          })}
        </span>
        <Button
          size="sm"
          variant="ghost"
          onClick={onBack}
          disabled={busy || (dirty && !saved)}
        >
          Back to saved
        </Button>
      </div>
      <h3 ref={heading} tabIndex={-1}>
        {item.title}
      </h3>
      <p>{[item.organization, item.location].filter(Boolean).join(" · ")}</p>
      <p className={styles["summary"]}>{item.summary}</p>
      <ul className={styles["facts"]}>
        {item.facts.slice(0, 4).map((fact, i) => (
          <li key={i}>{fact}</li>
        ))}
      </ul>
      <Link className={styles["textLink"]} href={item.href}>
        {item.kind === "job"
          ? "View current openings"
          : item.kind === "event"
            ? "View event & host details"
            : "View place"}
        <ArrowUpRight size={18} aria-hidden />
      </Link>
      <p className={styles["caption"]}>
        Details reflect when you saved this. Check the listing for changes.
      </p>
      <form
        className={styles["followup"]}
        onSubmit={(e) => {
          void (async () => {
            e.preventDefault();
            setBusy(true);
            setError("");
            setSaved(false);
            try {
              await nextStepsRequest({
                action: "context",
                id: item.id,
                note,
                projectId,
              });
              setSaved(true);
            } catch (err) {
              setError(
                err instanceof Error
                  ? err.message
                  : "Could not save. Try again.",
              );
            } finally {
              setBusy(false);
            }
          })();
        }}
      >
        <div className={styles["sectionLabel"]}>
          <h4>Plan your follow-up.</h4>
          <span>
            <Lock size={14} aria-hidden /> Only you
          </span>
        </div>
        <div className={styles["field"]}>
          <label htmlFor="saved-project">Connect to a project</label>
          <ProjectSelect
            id="saved-project"
            projects={projects}
            value={projectId}
            onChange={(v) => {
              setProjectId(v);
              setSaved(false);
            }}
            disabled={busy}
          />
        </div>
        <div className={styles["field"]}>
          <label htmlFor="saved-note">Your follow-up</label>
          <textarea
            id="saved-note"
            rows={5}
            maxLength={4000}
            value={note}
            disabled={busy}
            onChange={(e) => {
              setNote(e.target.value);
              setSaved(false);
            }}
            placeholder={
              item.kind === "event"
                ? "Why go? Who would you like to meet? Afterward, what came out of it?"
                : "Why is this useful? What will you do next? Keep notes as things develop."
            }
          />
        </div>
        <p className={styles["caption"]}>
          This note stays private, including on shared projects. Nothing is
          added to your public profile.
        </p>
        <div className={styles["actions"]}>
          <Button type="submit" disabled={busy || !dirty}>
            {busy ? "Saving…" : "Save follow-up"}
          </Button>
          {dirty && (
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setNote(item.note);
                setProjectId(item.projectId);
                setSaved(false);
              }}
            >
              Discard changes
            </Button>
          )}
          <span role="status">
            {saved ? "Saved to your account" : dirty ? "Unsaved changes" : ""}
          </span>
        </div>
      </form>
      {projectId && (
        <div className={styles["projectReturn"]}>
          <Link
            className={styles["textLink"]}
            href={`/app/${encodeURIComponent(projectId)}`}
          >
            Continue in your project <ArrowRight size={18} aria-hidden />
          </Link>
          <p className={styles["caption"]}>
            Add an update there when there’s progress to share.
          </p>
        </div>
      )}
      <div className={styles["remove"]}>
        {confirmRemove ? (
          <>
            <p>Remove this saved item and its private note?</p>
            <Button
              size="sm"
              variant="destructive"
              disabled={busy}
              onClick={() => {
                void (async () => {
                  setBusy(true);
                  setError("");
                  try {
                    await nextStepsRequest({ action: "remove", id: item.id });
                    onBack();
                  } catch {
                    setError("Could not remove this item. Try again.");
                  } finally {
                    setBusy(false);
                  }
                })();
              }}
            >
              Remove item
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => setConfirmRemove(false)}
            >
              Keep it
            </Button>
          </>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => setConfirmRemove(true)}
          >
            Remove from saved
          </Button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </article>
  );
}
export function NextSteps({
  projects,
  initialItemId,
  initialProjectId,
}: {
  projects: ProjectChoice[];
  initialProjectId?: string;
  initialItemId?: string;
}) {
  const { data, loading, error, refresh } = useNextSteps();
  const [selectedId, setSelectedId] = useState<string | null>(
    initialItemId ?? null,
  );
  const [filter, setFilter] = useState(initialProjectId ?? "");
  const heading = useRef<HTMLHeadingElement>(null);
  const selected = data.items.find((i) => i.id === selectedId);
  const visible = data.items.filter((i) => !filter || i.projectId === filter);
  return (
    <div className={styles["page"]}>
      <header className={styles["header"]}>
        <Link href="/app">
          Your collection <ArrowUpRight size={16} aria-hidden />
        </Link>
        <span>Private workspace</span>
      </header>
      <div className={styles["opening"]}>
        <h1>Saved</h1>
        <p>Places, events, and organizations you wanted to keep.</p>
      </div>
      {error && (
        <div role="alert">
          {error}{" "}
          <Button onClick={refresh} variant="secondary">
            Try again
          </Button>
        </div>
      )}
      <section aria-labelledby="saved-heading">
        <div className={styles["sectionLabel"]}>
          <h2
            className="sr-only"
            id="saved-heading"
            ref={heading}
            tabIndex={-1}
          >
            Saved items
          </h2>
          <span>
            <Lock size={14} aria-hidden /> Only you
          </span>
        </div>
        {selected ? (
          <SavedDetail
            key={selected.id}
            item={selected}
            projects={projects}
            onBack={() => {
              setSelectedId(null);
              heading.current?.focus();
            }}
          />
        ) : (
          <>
            <div className={styles["savedHeader"]}>
              <div className={styles["field"]}>
                <label htmlFor="saved-filter">Show saved items</label>
                <select
                  id="saved-filter"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="">All your saved items</option>
                  {projects
                    .filter((p) => p.privacy !== "encrypted")
                    .map((p) => (
                      <option value={p.id} key={p.id}>
                        {p.title}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            {loading ? (
              <p role="status">Loading saved items…</p>
            ) : error ? (
              <p>Saved items will appear when the connection is restored.</p>
            ) : visible.length ? (
              <ul className={styles["savedList"]}>
                {visible.map((item) => (
                  <li key={item.id}>
                    <button
                      className={styles["savedRow"]}
                      onClick={() => setSelectedId(item.id)}
                    >
                      <span>
                        {item.kind === "job"
                          ? "Hiring"
                          : item.kind === "event"
                            ? "Event"
                            : "Place"}
                      </span>
                      <span className={styles["itemBody"]}>
                        <strong>{item.title}</strong>
                        <span>
                          {item.note ||
                            item.location ||
                            "Add a follow-up note."}
                        </span>
                        {item.projectId && (
                          <small>
                            For{" "}
                            {projects.find((p) => p.id === item.projectId)
                              ?.title ?? "a connected project"}
                          </small>
                        )}
                      </span>
                      <ArrowRight size={20} aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className={styles["empty"]}>
                <Bookmark size={28} strokeWidth={1.5} aria-hidden />
                <p>
                  {filter
                    ? "Nothing connected to this project yet."
                    : "Keep something that catches your eye."}
                </p>
                <span>
                  Save an event, hiring organization, or place as you explore.
                  Come back here to connect it to a project and decide what to
                  do next.
                </span>
                {filter ? (
                  <Button variant="ghost" onClick={() => setFilter("")}>
                    See all saved items
                  </Button>
                ) : (
                  <Link className={styles["textLink"]} href="/events">
                    Find an event <ArrowRight size={16} aria-hidden />
                  </Link>
                )}
              </div>
            )}
          </>
        )}
      </section>
      <footer className={styles["browse"]}>
        <Link className={styles["textLink"]} href="/">
          Explore Buffalo <ArrowRight size={18} aria-hidden />
        </Link>
        <span>
          Saving is private. It doesn’t register you for an event or contact an
          organization.
        </span>
      </footer>
      {data.intention.text && (
        <details className={styles["previousDirection"]}>
          <summary>Your saved direction</summary>
          <IntentionEditor
            intention={data.intention}
            projects={projects}
            initialProjectId={initialProjectId}
          />
        </details>
      )}
    </div>
  );
}
export function NextStepsSummary({
  projectId,
  collection = false,
}: {
  projectId?: string;
  collection?: boolean;
}) {
  const { data, loading, error } = useNextSteps();
  const items = projectId
    ? data.items.filter((i) => i.projectId === projectId)
    : data.items;
  return (
    <section
      className={`${styles["teaser"]} ${collection ? styles["collectionSummary"] : ""}`}
      id={projectId ? undefined : "saved-items"}
      aria-label={projectId ? "Saved for this project" : "Saved around Buffalo"}
    >
      {collection ? (
        <div className={styles["collectionHeading"]}>
          <h2>Saved items</h2>
          {!loading && !error && <span>{items.length}</span>}
        </div>
      ) : (
        <>
          <span>
            {projectId ? "Saved for this project" : "Saved around Buffalo"}
          </span>
          <h2>{projectId ? "Your private notes" : "Saved items"}</h2>
        </>
      )}
      {loading ? (
        <p role="status">Loading saved items…</p>
      ) : error ? (
        <p>Saved items couldn’t load. Open your collection to try again.</p>
      ) : items.length ? (
        <ul className={styles["projectNotes"]}>
          {items.slice(0, 3).map((item) => (
            <li key={item.id}>
              <span className={styles["caption"]}>
                {item.kind === "event"
                  ? "Event"
                  : item.kind === "job"
                    ? "Hiring organization"
                    : "Place"}
              </span>
              <Link
                href={`/app/next?item=${encodeURIComponent(item.id)}${projectId ? `&project=${encodeURIComponent(projectId)}` : ""}`}
              >
                {item.title}
                <ArrowRight size={16} aria-hidden />
              </Link>
              <p>
                {projectId
                  ? item.note || item.location
                  : item.organization || item.location}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <>
          {collection && (
            <h3 className={styles["collectionEmptyTitle"]}>
              Keep what you find.
            </h3>
          )}
          <p>
            Save an event, place, or organization while you explore Buffalo.
          </p>
        </>
      )}
      <Link
        className={styles["textLink"]}
        href={
          items.length || error
            ? `/app/next${projectId ? `?project=${encodeURIComponent(projectId)}` : ""}`
            : "/"
        }
      >
        {items.length || error ? "Open saved items" : "Explore Buffalo"}
        <ArrowRight size={18} aria-hidden />
      </Link>
    </section>
  );
}
