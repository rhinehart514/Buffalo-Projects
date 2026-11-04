"use client";

// The projects grid on a builder's page, drawn to the compact dark frame in
// output/profiles/profiles-rethink.pen (gV067): 12px type, 40px rows,
// borderless ghost controls, and back-burner work apart with a dashed edge.

import { useCallback, useEffect, useState, type ReactNode } from "react";

import {
  Briefcase,
  Calendar,
  Copy,
  CornerDownLeft,
  Ellipsis,
  ExternalLink,
  FlameKindling,
  Folder,
  Github,
  Globe,
  ListFilter,
  Lock,
  Mail,
  Plus,
  Share2,
  SlackLogo,
  type LucideIcon,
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
type View = "all" | "backBurner";

// The frame's dark tokens: canvas #121514, surface #191D1C, raise #222726,
// ink #ECEDE9, ink-2 #A2AAA6, line #2B312F, edge #6A736F, accent #5AB0F7.
const ink = "text-[#ECEDE9]";
const ink2 = "text-[#A2AAA6]";

const ACTIVE_COLUMNS =
  "md:grid-cols-[minmax(160px,300fr)_minmax(64px,100fr)_minmax(150px,230fr)_minmax(130px,170fr)_minmax(110px,150fr)_minmax(90px,120fr)_minmax(60px,1fr)]";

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

/** 24px borderless control with a 12px icon: the frame's chip. */
function Ghost({
  icon: Icon,
  children,
  active = false,
  onClick,
  href,
  expanded,
}: {
  icon: LucideIcon;
  children: ReactNode;
  active?: boolean;
  onClick?: () => void;
  href?: string;
  expanded?: boolean;
}) {
  const className = `inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[6px] px-2 text-xs ${ink} hover:bg-[#222726] focus-blue ${
    active ? "bg-[#222726]" : ""
  }`;
  const inner = (
    <>
      <Icon size={12} aria-hidden="true" className={ink2} />
      {children}
    </>
  );
  if (href) {
    return (
      <a href={href} className={className}>
        {inner}
      </a>
    );
  }
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={onClick}
      className={className}
    >
      {inner}
    </button>
  );
}

function IconButton({
  icon: Icon,
  label,
  expanded,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  expanded: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-haspopup="menu"
      aria-expanded={expanded}
      onClick={onClick}
      className={`inline-flex size-[26px] shrink-0 items-center justify-center rounded-[6px] hover:bg-[#222726] focus-blue ${
        expanded ? "text-[#5AB0F7]" : ink2
      }`}
    >
      <Icon size={14} aria-hidden="true" />
    </button>
  );
}

function SectionHead({
  icon: Icon,
  label,
  count,
  id,
}: {
  icon: LucideIcon;
  label: string;
  count: string;
  id?: string;
}) {
  return (
    <h2 id={id} className="flex items-center gap-2 text-xs">
      <Icon size={14} aria-hidden="true" className={ink2} />
      <span className={`font-semibold ${ink}`}>{label}</span>
      <span className={`font-normal tabular-nums ${ink2}`}>{count}</span>
    </h2>
  );
}

function Spark({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <span aria-hidden="true" className="flex h-[18px] items-end gap-px">
      {values.map((value, index) => (
        <span
          key={index}
          className={`w-[3px] shrink-0 rounded-[1px] ${value ? "bg-[#A2AAA6]" : "bg-[#2B312F]"}`}
          style={{
            height: value
              ? `${Math.max(2, Math.round((value / max) * 18))}px`
              : "1px",
          }}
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
        className="size-[18px] shrink-0 rounded-[4px] object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`flex size-[18px] shrink-0 items-center justify-center rounded-[4px] bg-[#222726] text-[10px] font-medium ${ink2}`}
    >
      {row.title.slice(0, 1).toUpperCase()}
    </span>
  );
}

function People({ logins, edge }: { logins: string[]; edge: string }) {
  return (
    <span className="flex -space-x-1.5">
      {logins.map((login) => (
        <img
          key={login}
          src={`https://avatars.githubusercontent.com/${encodeURIComponent(login)}?s=40`}
          alt={login}
          title={login}
          width={20}
          height={20}
          className={`size-5 rounded-full bg-[#222726] outline outline-2 -outline-offset-1 ${edge}`}
        />
      ))}
    </span>
  );
}

function Commits({ row }: { row: ProfileGridRow }) {
  return (
    <span className="flex min-w-0 flex-row-reverse items-center justify-end gap-2.5 overflow-hidden md:flex-row md:justify-start">
      {row.commitsByDay.length > 0 ? (
        <Spark values={row.commitsByDay.slice(-28)} />
      ) : null}
      <span className={`text-xs font-medium tabular-nums ${ink}`}>
        {row.commits30d}
        {row.commitsCapped ? "+" : ""}
      </span>
    </span>
  );
}

function Deploys({ row }: { row: ProfileGridRow }) {
  if (row.deploys.length === 0) {
    return <span className={`text-xs ${ink2}`}>No deploys</span>;
  }
  const ok = row.deploys.filter((mark) => mark === "s").length;
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden="true" className="flex gap-[2px]">
        {[...row.deploys].reverse().map((mark, index) => (
          <span
            key={index}
            className={`h-3.5 w-1 rounded-[1px] ${
              mark === "s"
                ? "bg-[#4CC08F]"
                : mark === "f"
                  ? "bg-[#F07A6E]"
                  : "bg-[#2B312F]"
            }`}
          />
        ))}
      </span>
      <span
        className={`text-xs font-medium tabular-nums ${ok === 0 ? "text-[#F07A6E]" : ink}`}
      >
        {ok}/{row.deploys.length}
      </span>
    </span>
  );
}

function MatchList({
  title,
  matches,
  suffix = "",
}: {
  title: string;
  matches: GridMatches;
  /** Appended to each link, e.g. to open an event with this project chosen. */
  suffix?: string;
}) {
  return (
    <div className="min-w-0">
      <p className={`mb-1 text-[11px] ${ink2}`}>
        {title} <span className="tabular-nums">{matches.total}</span>
      </p>
      {matches.items.length === 0 ? (
        <p className={`text-xs ${ink2}`}>None right now.</p>
      ) : (
        <ul>
          {matches.items.map((item) => (
            <li key={item.id}>
              <a
                href={`${item.href}${suffix}`}
                className="-mx-2 flex h-8 items-center justify-between gap-3 rounded-[6px] px-2 text-xs hover:bg-[#222726] focus-blue"
              >
                <span className={`truncate font-medium ${ink}`}>
                  {item.title}
                </span>
                <span className={`shrink-0 truncate ${ink2}`}>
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

function MenuItem({
  icon: Icon,
  children,
  hint,
  onClick,
  href,
  disabled = false,
  checked,
}: {
  icon: LucideIcon;
  children: ReactNode;
  hint?: ReactNode;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
  checked?: boolean;
}) {
  const className = `flex h-8 w-full items-center gap-2 rounded-[6px] px-2 text-left text-xs ${ink} hover:bg-[#191D1C] disabled:opacity-50 focus-blue`;
  const inner = (
    <>
      <Icon size={14} aria-hidden="true" className={ink2} />
      <span className="flex-1 truncate">{children}</span>
      {checked !== undefined ? (
        <span
          aria-hidden="true"
          className={`flex h-4 w-7 items-center rounded-full p-0.5 ${
            checked ? "justify-end bg-[#5AB0F7]" : "justify-start bg-[#2B312F]"
          }`}
        >
          <span
            className={`size-3 rounded-full ${checked ? "bg-[#0B1B29]" : "bg-[#A2AAA6]"}`}
          />
        </span>
      ) : hint ? (
        <span className={`text-[11px] ${ink2}`}>{hint}</span>
      ) : null}
    </>
  );
  if (href) {
    return (
      <a
        role="menuitem"
        href={href}
        target={href.startsWith("http") ? "_blank" : undefined}
        rel="noopener noreferrer"
        className={className}
      >
        {inner}
      </a>
    );
  }
  return (
    <button
      type="button"
      role={checked === undefined ? "menuitem" : "menuitemcheckbox"}
      aria-checked={checked}
      disabled={disabled}
      onClick={onClick}
      className={className}
    >
      {inner}
    </button>
  );
}

function Menu({ children }: { children: ReactNode }) {
  return (
    <div
      role="menu"
      className="absolute right-0 top-8 z-30 flex w-[280px] max-w-[calc(100vw-32px)] flex-col gap-0.5 rounded-[10px] bg-[#222726] p-1.5 shadow-[0_8px_24px_#00000066]"
    >
      {children}
    </div>
  );
}

function Rule() {
  return <div className="my-0.5 h-px bg-[#2B312F]" />;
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
  const [menu, setMenu] = useState<{
    repo: string;
    kind: "share" | "more";
  } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [view, setView] = useState<View>("all");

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

  useEffect(() => {
    if (!menu) {
      return;
    }
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenu(null);
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menu]);

  const shown = ownerRows ?? rows;
  const active = shown.filter((row) => !row.backBurner);
  const parked = shown.filter((row) => row.backBurner);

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
    setMenu(null);
    if (!response.ok) {
      flash("That didn't save. Try again.");
      return;
    }
    await loadOwner();
  };

  const linkFor = (row: ProfileGridRow) => `${profileUrl}#${anchor(row.repo)}`;

  const copyLink = async (row: ProfileGridRow) => {
    try {
      await navigator.clipboard.writeText(linkFor(row));
      flash("Link copied");
    } catch {
      flash(linkFor(row));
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
      response.ok ? "Added to This Week in Buffalo" : "Make it public first",
    );
    setMenu(null);
  };

  const toggleMenu = (repo: string, kind: "share" | "more") =>
    setMenu((current) =>
      current?.repo === repo && current.kind === kind ? null : { repo, kind },
    );

  if (shown.length === 0) {
    if (!isOwner) {
      return null;
    }
    return (
      <section className="flex items-center justify-between gap-4 rounded-[12px] bg-[#121514] p-4 text-xs">
        <span className={`flex items-center gap-2 ${ink2}`}>
          <Folder size={14} aria-hidden="true" />
          Bring your projects in from GitHub to fill this grid.
        </span>
        <Ghost icon={Github} href="/app/import">
          Import
        </Ghost>
      </section>
    );
  }

  const actions = (row: ProfileGridRow) => {
    const share = menu?.repo === row.repo && menu.kind === "share";
    const more = menu?.repo === row.repo && menu.kind === "more";
    const mail = `mailto:?subject=${encodeURIComponent(row.title)}&body=${encodeURIComponent(linkFor(row))}`;
    return (
      <span className="relative flex items-center justify-end gap-1.5">
        <IconButton
          icon={Share2}
          label={`Share ${row.title}`}
          expanded={share}
          onClick={() => toggleMenu(row.repo, "share")}
        />
        <IconButton
          icon={Ellipsis}
          label={`More for ${row.title}`}
          expanded={more}
          onClick={() => toggleMenu(row.repo, "more")}
        />
        {share ? (
          <Menu>
            {isOwner ? (
              <>
                <MenuItem
                  icon={Globe}
                  checked={row.isPublic}
                  onClick={() => void setChoice(row, { public: !row.isPublic })}
                >
                  Public
                </MenuItem>
                <Rule />
              </>
            ) : null}
            <MenuItem icon={Copy} hint="⌘C" onClick={() => void copyLink(row)}>
              Copy link
            </MenuItem>
            {isOwner ? (
              <MenuItem
                icon={SlackLogo}
                hint={<CornerDownLeft size={12} aria-hidden="true" />}
                disabled={!row.isPublic}
                onClick={() => void suggest(row)}
              >
                Add to This Week in Buffalo
              </MenuItem>
            ) : null}
            <MenuItem icon={Mail} href={mail}>
              Email
            </MenuItem>
          </Menu>
        ) : null}
        {more ? (
          <Menu>
            {row.liveUrl ? (
              <MenuItem icon={ExternalLink} href={row.liveUrl}>
                Open site
              </MenuItem>
            ) : null}
            {row.repoUrl ? (
              <MenuItem icon={Github} href={row.repoUrl}>
                View code
              </MenuItem>
            ) : null}
            {isOwner ? (
              <>
                <MenuItem
                  icon={FlameKindling}
                  onClick={() =>
                    void setChoice(row, { backBurner: !row.backBurner })
                  }
                >
                  {row.backBurner
                    ? "Take off the back burner"
                    : "Move to back burner"}
                </MenuItem>
                <MenuItem icon={Folder} href="/app/import">
                  Manage on the Grid
                </MenuItem>
              </>
            ) : null}
            {!row.liveUrl && !row.repoUrl && !isOwner ? (
              <MenuItem icon={Copy} onClick={() => void copyLink(row)}>
                Copy link
              </MenuItem>
            ) : null}
          </Menu>
        ) : null}
      </span>
    );
  };

  const name = (row: ProfileGridRow) => (
    <span
      role="cell"
      className="flex min-w-0 items-center gap-2 overflow-hidden"
    >
      <ProjectMark row={row} />
      {row.liveUrl ? (
        <a
          href={row.liveUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`truncate text-xs font-medium ${ink} hover:text-[#5AB0F7] focus-blue`}
        >
          {row.title}
        </a>
      ) : (
        <span className={`truncate text-xs font-medium ${ink}`}>
          {row.title}
        </span>
      )}
    </span>
  );

  return (
    <section
      aria-labelledby="projects-grid-heading"
      className="min-w-0 space-y-3 rounded-[12px] bg-[#121514] p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <SectionHead
            id="projects-grid-heading"
            icon={Folder}
            label="Projects"
            count={`${active.length} active`}
          />
          <span className="flex items-center gap-1">
            <Ghost
              icon={ListFilter}
              active={view === "all"}
              onClick={() => setView("all")}
            >
              All {shown.length}
            </Ghost>
            {parked.length > 0 ? (
              <Ghost
                icon={FlameKindling}
                active={view === "backBurner"}
                onClick={() =>
                  setView((current) =>
                    current === "backBurner" ? "all" : "backBurner",
                  )
                }
              >
                Back burner {parked.length}
              </Ghost>
            ) : null}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {note ? (
            <span role="status" className={`text-[11px] ${ink2}`}>
              {note}
            </span>
          ) : null}
          {isOwner ? (
            <Ghost icon={Github} href="/app/import">
              Import
            </Ghost>
          ) : null}
        </div>
      </div>

      {view === "all" && active.length > 0 ? (
        <div
          role="table"
          aria-label="Projects"
          className="rounded-[8px] bg-[#191D1C]"
        >
          <div
            role="row"
            className={`hidden h-7 items-center gap-3 border-b border-[#2B312F] px-3 text-[11px] ${ink2} md:grid ${ACTIVE_COLUMNS}`}
          >
            <span role="columnheader">Project</span>
            <span role="columnheader">People</span>
            <span role="columnheader">Commits, 28d</span>
            <span role="columnheader">Deploys</span>
            <span role="columnheader">Jobs</span>
            <span role="columnheader">Events</span>
            <span role="columnheader" className="sr-only">
              Actions
            </span>
          </div>
          {active.map((row) => {
            const expanded = open?.repo === row.repo ? open.panel : null;
            const lit = expanded !== null || menu?.repo === row.repo;
            const toggle = (panel: Panel) =>
              setOpen((current) =>
                current?.repo === row.repo && current.panel === panel
                  ? null
                  : { repo: row.repo, panel },
              );
            return (
              <div
                key={row.repo}
                id={anchor(row.repo)}
                className="border-b border-[#2B312F] last:border-b-0"
              >
                <div
                  role="row"
                  className={`grid min-h-10 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-3 py-2 md:py-0 ${ACTIVE_COLUMNS} ${
                    lit ? "bg-[#222726]" : ""
                  }`}
                >
                  {name(row)}
                  <span role="cell">
                    <People
                      logins={row.people}
                      edge={lit ? "outline-[#222726]" : "outline-[#191D1C]"}
                    />
                  </span>
                  <span role="cell" className="min-w-0">
                    <Commits row={row} />
                  </span>
                  <span role="cell">
                    <Deploys row={row} />
                  </span>
                  <span role="cell">
                    {row.jobs ? (
                      <Ghost
                        icon={Briefcase}
                        active={expanded === "jobs"}
                        expanded={expanded === "jobs"}
                        onClick={() => toggle("jobs")}
                      >
                        {row.jobs.total} {row.jobs.basis}
                      </Ghost>
                    ) : null}
                  </span>
                  <span role="cell">
                    <Ghost
                      icon={Calendar}
                      active={expanded === "events"}
                      expanded={expanded === "events"}
                      onClick={() => toggle("events")}
                    >
                      {row.events.total} events
                    </Ghost>
                  </span>
                  <span
                    role="cell"
                    className="col-start-2 row-start-1 md:col-start-auto md:row-start-auto"
                  >
                    {actions(row)}
                  </span>
                </div>
                {expanded ? (
                  <div className="border-t border-[#2B312F] px-3 py-3">
                    {expanded === "jobs" && row.jobs ? (
                      <MatchList
                        title={`Buffalo jobs asking for ${row.jobs.basis}`}
                        matches={row.jobs}
                      />
                    ) : null}
                    {expanded === "events" ? (
                      <MatchList
                        title={row.events.basis}
                        matches={row.events}
                        suffix={
                          isOwner
                            ? `?going=1&bring=${encodeURIComponent(row.repo)}`
                            : ""
                        }
                      />
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}

      {parked.length > 0 ? (
        <>
          <div className="flex items-center justify-between gap-2 pt-2">
            <SectionHead
              icon={FlameKindling}
              label="Back burner"
              count={String(parked.length)}
            />
            <span className={`hidden text-[11px] sm:inline ${ink2}`}>
              Public ones take community help
            </span>
          </div>
          <div
            role="table"
            aria-label="Back burner"
            className="flex flex-col gap-2"
          >
            {parked.map((row) => (
              <div
                key={row.repo}
                id={anchor(row.repo)}
                role="row"
                className={`grid min-h-10 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-3 gap-y-2 rounded-[8px] border border-dashed border-[#6A736F] px-3 py-2 md:py-0 ${ACTIVE_COLUMNS}`}
              >
                {name(row)}
                <span role="cell">
                  <People logins={row.people} edge="outline-[#121514]" />
                </span>
                <span role="cell" className="min-w-0">
                  <Commits row={row} />
                </span>
                <span
                  role="cell"
                  className={`flex items-center gap-1.5 text-xs ${ink}`}
                >
                  {row.isPublic ? (
                    <Globe size={12} aria-hidden="true" className={ink2} />
                  ) : (
                    <Lock size={12} aria-hidden="true" className={ink2} />
                  )}
                  {row.isPublic ? "Public" : "Private"}
                </span>
                <span
                  role="cell"
                  className="col-start-2 row-start-1 flex items-center justify-end gap-1.5 md:col-span-3 md:col-start-auto md:row-start-auto"
                >
                  {isOwner && !row.isPublic ? (
                    <Ghost
                      icon={Globe}
                      onClick={() => void setChoice(row, { public: true })}
                    >
                      Make public
                    </Ghost>
                  ) : null}
                  {!isOwner ? (
                    <a
                      href={row.repoUrl ?? contactHref ?? "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-[6px] bg-[#5AB0F7] px-2.5 text-xs font-medium text-[#0B1B29] focus-blue"
                    >
                      <Plus size={12} aria-hidden="true" />
                      Contribute
                    </a>
                  ) : null}
                  {actions(row)}
                </span>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}
