"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  Briefcase,
  Calendar,
  ChevronDown,
  CircleDashed,
  Copy,
  Folder,
  Globe,
  Lock,
  Plus,
  Send,
  Share2,
} from "@/icons";
import type { GridMatches, ProfileGridRow } from "@/projectImport/profileGrid";

interface Props {
  handle: string;
  profileUrl: string;
  /** Public rows, read on the server. */
  rows: ProfileGridRow[];
  contactHref: string | null;
  /** A row opened on first render, for fixtures and deep links. */
  initialOpen?: { repo: string; panel: "jobs" | "events" } | null;
}

type Choice = {
  show: boolean;
  title?: string;
  public?: boolean;
  backBurner?: boolean;
};
type Panel = "jobs" | "events";

const COLUMNS =
  "md:grid-cols-[minmax(180px,2fr)_64px_minmax(150px,1.3fr)_112px_minmax(110px,1fr)_minmax(110px,1fr)_72px]";

function anchor(repo: string): string {
  return `project-${repo.replace(/[^\w-]+/g, "-").toLowerCase()}`;
}

async function idToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const user = getAuth().currentUser;
  return user ? user.getIdToken() : null;
}

/** The signed-in owner of this page, checked the same way the owner toolbar does. */
function useIsOwner(handle: string): boolean {
  const [isOwner, setIsOwner] = useState(false);
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    void import("firebase/auth")
      .then(({ getAuth, onAuthStateChanged }) => {
        unsubscribe = onAuthStateChanged(getAuth(), (user) => {
          if (!user) {
            setIsOwner(false);
            return;
          }
          void user
            .getIdToken()
            .then((token) =>
              fetch("/api/builder", {
                headers: { Authorization: `Bearer ${token}` },
              }),
            )
            .then(async (response) => {
              if (!response.ok) {
                setIsOwner(false);
                return;
              }
              // SAFETY: /api/builder answers the signed-in builder or null.
              const data = (await response.json()) as {
                builder?: { handle?: string } | null;
              };
              setIsOwner(data.builder?.handle === handle);
            })
            .catch(() => setIsOwner(false));
        });
      })
      .catch(() => undefined);
    return () => unsubscribe?.();
  }, [handle]);
  return isOwner;
}

function Spark({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <span aria-hidden="true" className="flex h-4 items-end gap-px">
      {values.map((value, index) => (
        <span
          key={index}
          className={`w-[3px] rounded-[1px] ${value ? "bg-foreground-secondary" : "bg-border"}`}
          style={{ height: `${Math.max(8, Math.round((value / max) * 100))}%` }}
        />
      ))}
    </span>
  );
}

/** The site's favicon, or the project's first letter when there is none. */
function ProjectMark({ row }: { row: ProfileGridRow }) {
  const [failed, setFailed] = useState(false);
  if (row.iconHost && !failed) {
    return (
      <img
        src={`/api/project-import/icon?host=${encodeURIComponent(row.iconHost)}`}
        alt=""
        width={18}
        height={18}
        onError={() => setFailed(true)}
        className="size-[18px] shrink-0 rounded"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex size-[18px] shrink-0 items-center justify-center rounded bg-muted text-[10px] font-semibold text-foreground-secondary"
    >
      {row.title.slice(0, 1).toUpperCase()}
    </span>
  );
}

function Deploys({ marks }: { marks: ProfileGridRow["deploys"] }) {
  if (marks.length === 0) {
    return <span className="text-xs text-foreground-tertiary">No deploys</span>;
  }
  const ok = marks.filter((mark) => mark === "s").length;
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden="true" className="flex gap-[2px]">
        {[...marks].reverse().map((mark, index) => (
          <span
            key={index}
            className={`h-3.5 w-1 rounded-[1px] ${
              mark === "s"
                ? "bg-success"
                : mark === "f"
                  ? "bg-destructive"
                  : "bg-border"
            }`}
          />
        ))}
      </span>
      <span
        className={`text-xs tabular-nums ${ok === 0 ? "text-destructive" : "text-foreground"}`}
      >
        {ok}/{marks.length}
      </span>
    </span>
  );
}

function CountButton({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: typeof Briefcase;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={active}
      onClick={onClick}
      className={`inline-flex h-6 items-center gap-1.5 rounded-md border px-2 text-xs focus-blue ${
        active
          ? "border-primary text-foreground"
          : "border-border text-foreground-secondary hover:text-foreground"
      }`}
    >
      <Icon size={12} aria-hidden="true" />
      {label}
    </button>
  );
}

function MatchList({
  title,
  matches,
}: {
  title: string;
  matches: GridMatches;
}) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-xs text-foreground-secondary">
        {title} <span className="tabular-nums">{matches.total}</span>
      </p>
      {matches.items.length === 0 ? (
        <p className="text-xs text-foreground-tertiary">None right now.</p>
      ) : (
        <ul>
          {matches.items.map((item) => (
            <li key={item.id}>
              <a
                href={item.href}
                className="flex items-baseline justify-between gap-3 py-1.5 text-xs hover:text-primary focus-blue"
              >
                <span className="truncate text-foreground">{item.title}</span>
                <span className="shrink-0 truncate text-foreground-secondary">
                  {item.detail}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ProjectsGrid({
  handle,
  profileUrl,
  rows,
  contactHref,
  initialOpen = null,
}: Props) {
  const isOwner = useIsOwner(handle);
  const [ownerRows, setOwnerRows] = useState<ProfileGridRow[] | null>(null);
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [open, setOpen] = useState<{ repo: string; panel: Panel } | null>(
    initialOpen,
  );
  const [menu, setMenu] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [onlyBackBurner, setOnlyBackBurner] = useState(false);

  const loadOwner = useCallback(async () => {
    const token = await idToken();
    if (!token) {
      return;
    }
    const response = await fetch("/api/project-import/profile-grid", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      return;
    }
    // SAFETY: our own profile-grid route returns exactly this shape.
    const data = (await response.json()) as {
      rows: ProfileGridRow[];
      choices: Record<string, Choice>;
    };
    setOwnerRows(data.rows);
    setChoices(data.choices);
  }, []);

  useEffect(() => {
    if (isOwner) {
      void loadOwner();
    }
  }, [isOwner, loadOwner]);

  const shown = ownerRows ?? rows;
  const backBurnerCount = shown.filter((row) => row.backBurner).length;
  const visible = useMemo(
    () => (onlyBackBurner ? shown.filter((row) => row.backBurner) : shown),
    [onlyBackBurner, shown],
  );

  const flash = (text: string) => {
    setNote(text);
    window.setTimeout(() => setNote(null), 2400);
  };

  const setChoice = async (row: ProfileGridRow, change: Partial<Choice>) => {
    const token = await idToken();
    if (!token) {
      return;
    }
    const choice: Choice = { show: true, ...choices[row.repo], ...change };
    const response = await fetch("/api/project-import", {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ repo: row.repo, choice }),
    });
    if (!response.ok) {
      flash("That didn't save. Try again.");
      return;
    }
    await loadOwner();
  };

  const copyLink = async (row: ProfileGridRow) => {
    const url = `${profileUrl}#${anchor(row.repo)}`;
    try {
      await navigator.clipboard.writeText(url);
      flash("Link copied");
    } catch {
      flash(url);
    }
    setMenu(null);
  };

  const suggest = async (row: ProfileGridRow) => {
    const token = await idToken();
    if (!token) {
      return;
    }
    const response = await fetch("/api/project-import/this-week", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ repo: row.repo }),
    });
    flash(
      response.ok
        ? "Suggested for This Week in Buffalo"
        : "Make it public first",
    );
    setMenu(null);
  };

  if (shown.length === 0) {
    if (!isOwner) {
      return null;
    }
    return (
      <section className="flex items-center justify-between gap-4 rounded-lg border border-dashed border-border px-4 py-3 text-sm">
        <span className="flex items-center gap-2 text-foreground-secondary">
          <Folder size={14} aria-hidden="true" />
          Bring your projects in from GitHub to fill this grid.
        </span>
        <a
          href="/app/import"
          className="text-primary hover:underline focus-blue"
        >
          Open the Grid
        </a>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="projects-grid-heading"
      className="min-w-0 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h2
            id="projects-grid-heading"
            className="flex items-center gap-2 text-sm font-semibold text-foreground"
          >
            <Folder
              size={14}
              aria-hidden="true"
              className="text-foreground-secondary"
            />
            Projects
            <span className="font-normal tabular-nums text-foreground-secondary">
              {shown.length - backBurnerCount}
            </span>
          </h2>
          {backBurnerCount > 0 ? (
            <CountButton
              icon={CircleDashed}
              label={`Back burner ${backBurnerCount}`}
              active={onlyBackBurner}
              onClick={() => setOnlyBackBurner((value) => !value)}
            />
          ) : null}
        </div>
        <div className="flex items-center gap-3 text-xs">
          {note ? (
            <span role="status" className="text-foreground-secondary">
              {note}
            </span>
          ) : null}
          {isOwner ? (
            <a
              href="/app/import"
              className="text-foreground-secondary hover:text-foreground focus-blue"
            >
              Manage on the Grid
            </a>
          ) : null}
        </div>
      </div>

      <div
        role="table"
        aria-label="Projects"
        className="overflow-visible rounded-lg border border-border bg-card text-sm"
      >
        <div
          role="row"
          className={`hidden h-7 items-center gap-3 border-b border-border px-3 text-[11px] text-foreground-secondary md:grid ${COLUMNS}`}
        >
          <span role="columnheader">Project</span>
          <span role="columnheader">People</span>
          <span role="columnheader">Commits, 30 days</span>
          <span role="columnheader">Deploys</span>
          <span role="columnheader">Jobs</span>
          <span role="columnheader">Events</span>
          <span role="columnheader" className="sr-only">
            Share
          </span>
        </div>
        {visible.map((row) => {
          const expanded = open?.repo === row.repo ? open.panel : null;
          const toggle = (panel: Panel) =>
            setOpen((current) =>
              current?.repo === row.repo && current.panel === panel
                ? null
                : { repo: row.repo, panel },
            );
          const choice = choices[row.repo];
          return (
            <div
              key={row.repo}
              id={anchor(row.repo)}
              className={`relative border-b border-border last:border-b-0 ${
                row.backBurner
                  ? "m-1.5 rounded-md border border-dashed !border-foreground-tertiary"
                  : ""
              }`}
            >
              <div
                role="row"
                className={`grid min-h-10 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-3 py-2 md:py-0 ${COLUMNS}`}
              >
                <span
                  role="cell"
                  className="col-span-2 flex min-w-0 items-center gap-2 md:col-span-1"
                >
                  <ProjectMark row={row} />
                  {row.liveUrl ? (
                    <a
                      href={row.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="truncate font-medium text-foreground hover:text-primary focus-blue"
                    >
                      {row.title}
                    </a>
                  ) : (
                    <span className="truncate font-medium text-foreground">
                      {row.title}
                    </span>
                  )}
                  {isOwner ? (
                    row.isPublic ? (
                      <Globe
                        size={12}
                        aria-label="Public"
                        className="shrink-0 text-foreground-tertiary"
                      />
                    ) : (
                      <Lock
                        size={12}
                        aria-label="Only you"
                        className="shrink-0 text-foreground-tertiary"
                      />
                    )
                  ) : null}
                </span>
                <span role="cell" className="flex -space-x-1.5">
                  {row.people.map((login) => (
                    <img
                      key={login}
                      src={`https://avatars.githubusercontent.com/${encodeURIComponent(login)}?s=40`}
                      alt={login}
                      title={login}
                      width={20}
                      height={20}
                      className="size-5 rounded-full border-2 border-card bg-muted"
                    />
                  ))}
                </span>
                <span
                  role="cell"
                  className="flex min-w-0 items-center gap-2 overflow-hidden"
                >
                  <span className="w-9 shrink-0 text-xs tabular-nums text-foreground">
                    {row.commits30d}
                    {row.commitsCapped ? "+" : ""}
                  </span>
                  {row.commitsByDay.length > 0 ? (
                    <Spark values={row.commitsByDay} />
                  ) : null}
                </span>
                <span role="cell">
                  <Deploys marks={row.deploys} />
                </span>
                <span role="cell">
                  {row.jobs ? (
                    <CountButton
                      icon={Briefcase}
                      label={`${row.jobs.total} ${row.jobs.basis}`}
                      active={expanded === "jobs"}
                      onClick={() => toggle("jobs")}
                    />
                  ) : (
                    <span className="text-xs text-foreground-tertiary">
                      No match
                    </span>
                  )}
                </span>
                <span role="cell">
                  <CountButton
                    icon={Calendar}
                    label={`${row.events.total} events`}
                    active={expanded === "events"}
                    onClick={() => toggle("events")}
                  />
                </span>
                <span role="cell" className="relative flex justify-end gap-1.5">
                  {row.backBurner && !isOwner ? (
                    <a
                      href={row.repoUrl ?? contactHref ?? "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-6 items-center gap-1 rounded-md bg-primary px-2 text-xs font-medium text-primary-foreground focus-blue"
                    >
                      <Plus size={12} aria-hidden="true" />
                      Contribute
                    </a>
                  ) : null}
                  <button
                    type="button"
                    aria-label={`Share ${row.title}`}
                    aria-expanded={menu === row.repo}
                    onClick={() =>
                      setMenu((current) =>
                        current === row.repo ? null : row.repo,
                      )
                    }
                    className="inline-flex size-6 items-center justify-center rounded-md border border-border text-foreground-secondary hover:text-foreground focus-blue"
                  >
                    <Share2 size={13} aria-hidden="true" />
                  </button>
                  {menu === row.repo ? (
                    <div
                      role="menu"
                      className="absolute right-0 top-8 z-20 w-64 rounded-lg border border-border bg-card p-1 text-sm shadow-lg"
                    >
                      {isOwner ? (
                        <>
                          <button
                            type="button"
                            role="menuitemcheckbox"
                            aria-checked={row.isPublic}
                            onClick={() =>
                              void setChoice(row, { public: !row.isPublic })
                            }
                            className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-left hover:bg-muted focus-blue"
                          >
                            <Globe
                              size={14}
                              aria-hidden="true"
                              className="text-foreground-secondary"
                            />
                            <span className="flex-1">Public on your page</span>
                            <span
                              aria-hidden="true"
                              className={`flex h-4 w-7 items-center rounded-full p-0.5 ${row.isPublic ? "justify-end bg-primary" : "justify-start bg-border"}`}
                            >
                              <span className="size-3 rounded-full bg-card" />
                            </span>
                          </button>
                          <button
                            type="button"
                            role="menuitemcheckbox"
                            aria-checked={row.backBurner}
                            onClick={() =>
                              void setChoice(row, {
                                backBurner: !(
                                  choice?.backBurner ?? row.backBurner
                                ),
                              })
                            }
                            className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-left hover:bg-muted focus-blue"
                          >
                            <CircleDashed
                              size={14}
                              aria-hidden="true"
                              className="text-foreground-secondary"
                            />
                            <span className="flex-1">
                              {row.backBurner
                                ? "Take off the back burner"
                                : "Move to back burner"}
                            </span>
                          </button>
                          <div className="my-1 h-px bg-border" />
                        </>
                      ) : null}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => void copyLink(row)}
                        className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-left hover:bg-muted focus-blue"
                      >
                        <Copy
                          size={14}
                          aria-hidden="true"
                          className="text-foreground-secondary"
                        />
                        Copy link
                      </button>
                      {isOwner ? (
                        <button
                          type="button"
                          role="menuitem"
                          disabled={!row.isPublic}
                          onClick={() => void suggest(row)}
                          className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-left hover:bg-muted disabled:opacity-50 focus-blue"
                        >
                          <Send
                            size={14}
                            aria-hidden="true"
                            className="text-foreground-secondary"
                          />
                          Suggest for This Week in Buffalo
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </span>
              </div>
              {expanded ? (
                <div className="grid gap-4 border-t border-border bg-muted/40 px-3 py-3 md:grid-cols-2">
                  {expanded === "jobs" && row.jobs ? (
                    <MatchList
                      title={`Buffalo jobs asking for ${row.jobs.basis}`}
                      matches={row.jobs}
                    />
                  ) : null}
                  {expanded === "events" ? (
                    <MatchList title={row.events.basis} matches={row.events} />
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setOpen(null)}
                    className="flex items-center gap-1 self-start justify-self-end text-xs text-foreground-secondary hover:text-foreground focus-blue"
                  >
                    <ChevronDown
                      size={12}
                      aria-hidden="true"
                      className="rotate-180"
                    />
                    Close
                  </button>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
