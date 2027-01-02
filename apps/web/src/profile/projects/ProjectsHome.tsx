"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { AgentWay } from "./AgentWay";
import type { Around } from "./around";
import { AroundYou } from "./AroundYou";
import { Delivered } from "./Delivered";
import { FirstStep } from "./FirstStep";
import { failed } from "./frame";
import { suggest, type Suggestion } from "./intent";
import { takeKeepHandoff } from "./keepHandoff";
import { LastCheckIn } from "./LastCheckIn";
import { deleteWithUndo, useLeaving } from "./leaving";
import {
  ProjectsTable,
  stampOf,
  type Readings,
  type TableHandle,
  usePhone,
} from "./measures/ProjectsTable";
import { Queue } from "./measures/Queue";
import type { TeamMove } from "./measures/RowMenu";
import { shownName, type RowView } from "./measures/rows";
import { ImportPanel, WAYS, type Candidates, type Way } from "./panes";
import styles from "./ProjectsHome.module.css";
import { ProjectsTabs, SOURCES_TAB } from "./ProjectsTabs";
import { RepoPicker, type Adding } from "./RepoPicker";
import { useWaitingOnYou } from "./useWaitingOnYou";
import { useYourWants, WantsAsk, WantsRoute } from "./Wants";
import { YourAhead } from "./YourAhead";

import type { Want } from "@/builders/wants";
import { Link } from "@/components/common/Link";
import { AskField } from "@/components/patterns/AskField";
import { CommandField } from "@/components/patterns/CommandField";
import { PageBar } from "@/components/patterns/Instrument";
import { PageCover, PageSheet } from "@/components/patterns/PageHead";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Collapsible } from "@/components/ui/Collapsible";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { CaretRight } from "@/icons";
import { whyFailed } from "@/lib/http/whyFailed";
import { PROJECTS_PATH } from "@/lib/pagePaths";
import {
  fetchLookedAt,
  fetchYourProjects,
  LOOKED,
  PROJECTS,
  readReadings,
  useReadings,
  useYourProjects,
} from "@/profile/ownerData";
import {
  addRepository,
  keepYourProject,
  readYourNews,
  repositoryCandidates,
  setBackBurner,
  type YourProject,
  type YourProjects,
} from "@/profile/public/record/ownerActions";
import { ownerToken } from "@/profile/public/record/ownerClient";
import { JoinRequests } from "@/profile/public/record/Share";
import { useShellYoursStore } from "@/profile/yourProjectsStore";
import { queueOf } from "@/projectRecord/queue";
import { repoFullName } from "@/projectRecord/repoName";
import { clientRequest } from "@/services/http/clientRequest";
import { useAuthStore } from "@/stores/authStore";
import { readOwner, useHeldRead } from "@/stores/ownerReads";
import { TeamJoin, TeamPanel, teamInAddress } from "@/teams/TeamPanel";

/*
 * Projects, the signed-in home (the Instrument frame): the bar with
 * one blue "Start a project", four figures across every project, then one table
 * of every project you are on, each column a chart of our own measures read
 * from its connected sources. Starting opens under the bar.
 */

/** One repository or site address, read as a source rather than kept as words. */
function isAddress(text: string): boolean {
  return (
    !/\s/u.test(text) &&
    (repoFullName(text) !== null ||
      /^(?:https?:\/\/)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[/?#]\S*)?$/iu.test(text))
  );
}

/** How often an open page checks for records that arrived. */
const POLL_MS = 45_000;
/** Repositories read at once when several are added together. */
const ADD_AT_ONCE = 3;

type Yours =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly value: YourProjects | null }
  | { readonly status: "failed"; readonly error: string };

/** A phone's bar has no room for the filter: past this many, it leads the page. */
const PHONE_FILTER_FROM = 6;
/** Before your projects are read; one object, so the board's rows stay put. */
const WAITING: Readings = { status: "loading" };
/** Rows held while your projects are first read, when the count isn't known. */
const ROWS_HELD = 3;

/**
 * The board before your projects are read, holding its room: Needs you, then
 * a line per project the sidebar last knew of.
 */
function BoardWaiting({ uid }: { uid: string | null }) {
  const known = useShellYoursStore((state) => state.yours?.projects.length);
  if (known === 0) {
    return (
      <p className={styles["note"]} role="status">
        Opening your projects…
      </p>
    );
  }
  return (
    <>
      <Queue uid={uid} items={null} />
      <div className={styles["held"]} aria-busy="true">
        <span className="sr-only" role="status">
          Opening your projects…
        </span>
        {Array.from({ length: known ?? ROWS_HELD }, (_, i) => (
          <Skeleton key={i} variant="text" />
        ))}
      </div>
    </>
  );
}

export function ProjectsHome({
  start,
  keep,
  add,
  around,
  today,
  wants = [],
  onWants,
  onBring,
}: {
  /** What they want from Buffalo, picked before the first project. */
  wants?: readonly Want[];
  onWants?: ((wants: Want[]) => void) | undefined;
  /** Buffalo's day, from the server, so routes count days as the catalog does. */
  today: string;
  /** Opens the start flow at your agent's line. */
  onBring?: (() => void) | undefined;
  /** What is open in Buffalo around every project: Tuesday night, deadlines. */
  around: Around;
  /** Back from GitHub sign-in: open the import on its repositories. */
  add: string;
  /** Typed somewhere else (/check, a link): run it as if typed here. */
  start: string;
  /** Typed before signing in with GitHub: kept now only after that handoff. */
  keep: string;
}) {
  const router = useRouter();
  const phone = usePhone();
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  const [said, setSaid] = useState(start);
  const [keeping, setKeeping] = useState(false);
  // A pasted repository or site takes a few seconds to read.
  const [readingAddress, setReadingAddress] = useState(false);
  const [way, setWay] = useState<Way | null>(
    add === "github" ? "github" : null,
  );
  // The field and the ways in, under the bar: open when asked, when a
  // handoff or a typed idea arrives, and always while there is no project.
  const [adding, setAdding] = useState(Boolean(add || start.trim() || keep));
  const [landed, setLanded] = useState<string | null>(null);
  const [repos, setRepos] = useState<Candidates>({ status: "loading" });
  const [addingRepos, setAddingRepos] = useState<Adding | null>(null);
  const ran = useRef(false);
  const field = useRef<HTMLInputElement>(null);
  const table = useRef<TableHandle>(null);
  const [typed, setTyped] = useState("");
  const [view, setView] = useState<RowView>({ kind: "all" });
  const polled = useRef<string>(new Date().toISOString());
  // A beat for the poll to re-render on, so an agent's thirty minutes run
  // out on time.
  const [, setBeat] = useState(0);

  // Your projects and their readings come from the cache every signed-in
  // page shares: shown at once when held, read again behind them.
  const projectsRead = useYourProjects(initialized ? uid : null);
  const yours = useMemo<Yours>(
    () =>
      projectsRead.value !== undefined
        ? { status: "ready", value: projectsRead.value }
        : projectsRead.error
          ? { status: "failed", error: projectsRead.error }
          : { status: "loading" },
    [projectsRead.value, projectsRead.error],
  );
  const readingIds = useMemo(
    () =>
      (projectsRead.value?.projects ?? [])
        .filter((item) => item.project.status !== "paused")
        .map((item) => item.project.id),
    [projectsRead.value],
  );
  // When the person last looked before this sitting: what arrived after it
  // rises, marked. Read once a sitting (held across pages, so coming back
  // keeps the marks); undefined until it is.
  const looked = useHeldRead<string | null>(uid, LOOKED);
  const since = looked.at ? (looked.value ?? null) : undefined;
  const lookedAt = since ?? null;
  useEffect(() => {
    if (uid && !looked.at) {
      void readOwner(uid, LOOKED, fetchLookedAt);
    }
  }, [uid, looked.at]);
  // Until the marks are read, the plain readings (the same charts) show.
  const held = useReadings(uid, readingIds, lookedAt);
  const readings: Readings = projectsRead.value === undefined ? WAITING : held;
  useEffect(() => {
    if (uid && readingIds.length && since !== undefined) {
      polled.current = new Date().toISOString();
      void readReadings(uid, readingIds, since);
    }
  }, [uid, readingIds, since]);

  const readMeasures = useCallback(
    async (ids: readonly string[]) => {
      if (uid && ids.length) {
        await readReadings(uid, ids, since ?? null, { force: true });
      }
    },
    [uid, since],
  );

  const load = useCallback(async () => {
    if (!uid) {
      return;
    }
    const { value } = await readOwner(uid, PROJECTS, fetchYourProjects, {
      force: true,
    });
    await readMeasures(
      (value?.projects ?? [])
        .filter((item) => item.project.status !== "paused")
        .map((item) => item.project.id),
    );
    // A project kept, renamed or let go here shows in the sidebar too.
    void useShellYoursStore.getState().refresh();
  }, [uid, readMeasures]);

  const keepIt = useCallback(
    async (text: string) => {
      setKeeping(true);
      try {
        const kept = await keepYourProject(await ownerToken(), text);
        if (!kept.ok) {
          failed(kept.error);
          return;
        }
        setSaid("");
        setAdding(false);
        say({
          look: "toast",
          text: "Kept. Only you see it.",
          irreversible: true,
        });
        await load();
      } catch (error) {
        failed(error instanceof Error ? error.message : "Couldn’t keep it.");
      } finally {
        setKeeping(false);
      }
    },
    [load],
  );

  /** A repository or site address, read right away into a private project. */
  const addAddress = useCallback(
    async (address: string) => {
      const added = await ownerToken()
        .then((token) => addRepository(token, address.trim()))
        .catch(() => ({ ok: false as const, error: "Couldn’t add it." }));
      if (!added.ok) {
        failed(added.error);
        return;
      }
      say({
        look: "toast",
        text: added.value.line ?? "Added. Only you see it.",
        irreversible: true,
      });
      setSaid((now) => (now.trim() === address.trim() ? "" : now));
      setWay(null);
      setAdding(false);
      await load();
    },
    [load],
  );

  // Your GitHub repositories not yet on a project, from the read GitHub
  // sign-in already made. Read once the builder exists.
  const builderReady = projectsRead.value !== undefined;
  useEffect(() => {
    if (!uid || !builderReady) {
      return undefined;
    }
    let live = true;
    void ownerToken()
      .then(repositoryCandidates)
      .then((result) => {
        if (live) {
          setRepos({ status: "ready", list: result.ok ? result.value : [] });
        }
      })
      .catch(() => live && setRepos({ status: "ready", list: [] }));
    return () => {
      live = false;
    };
  }, [uid, builderReady]);

  // What waits on you across every project (handoffs: your move, and what
  // you asked for that sits with someone else).
  const waiting = useWaitingOnYou(uid, builderReady);

  /**
   * Every ticked repository becomes its own private project, read now, a
   * few at a time; the table takes over once they are all in.
   */
  const addRepos = useCallback(
    async (fullNames: readonly string[]) => {
      if (!fullNames.length) {
        return;
      }
      let done = 0;
      const added: string[] = [];
      const problems: string[] = [];
      setAddingRepos({ done, of: fullNames.length });
      // Quietest first, so the busiest is kept last and leads the table.
      const queue = [...fullNames].reverse();
      const worker = async () => {
        for (let name = queue.shift(); name; name = queue.shift()) {
          const result = await ownerToken()
            .then((token) => addRepository(token, name))
            .catch(() => ({ ok: false as const, error: "Couldn’t add it." }));
          if (result.ok) {
            added.push(name);
          } else {
            problems.push(`${name}: ${result.error}`);
          }
          done += 1;
          setAddingRepos({ done, of: fullNames.length });
        }
      };
      await Promise.all(
        Array.from({ length: Math.min(ADD_AT_ONCE, fullNames.length) }, worker),
      );
      await load();
      setRepos((now) =>
        now.status === "ready"
          ? {
              status: "ready",
              list: now.list.filter((repo) => !added.includes(repo.fullName)),
            }
          : now,
      );
      setAddingRepos(null);
      if (added.length) {
        setWay(null);
        setAdding(false);
        say({
          look: "toast",
          text:
            added.length === 1
              ? "Added. Only you see it."
              : `Added ${added.length} projects. Only you see them.`,
          irreversible: true,
        });
      }
      if (problems.length) {
        failed(
          problems.length === 1
            ? `Couldn’t add ${problems[0]}`
            : `Couldn’t add ${problems.length}: ${problems.join("; ")}`,
        );
      }
    },
    [load],
  );

  useEffect(() => {
    if (!initialized || !uid) {
      return;
    }
    if (ran.current) {
      return;
    }
    ran.current = true;
    if (keep || start) {
      // At once: read again from the address, these words would be saved for
      // whoever is signed in by then.
      window.history.replaceState(null, "", PROJECTS_PATH);
    }
    if (keep) {
      if (takeKeepHandoff(keep)) {
        void keepIt(keep);
      } else {
        // A link someone sent: put the words in the field and let them choose.
        setSaid(keep);
        setAdding(true);
        field.current?.focus();
        say({
          look: "toast",
          text: "Press Start to keep it as your project.",
          irreversible: true,
        });
      }
    } else if (start.trim().length >= 3) {
      void keepIt(start.trim());
    }
  }, [initialized, uid, keep, start, load, keepIt]);

  // Records that arrive while the page is open move into their cells: a
  // small check a minute for anything new, then only the projects that
  // moved are read again.
  useEffect(() => {
    if (!uid || !readingIds.length || since === undefined) {
      return undefined;
    }
    const tick = async () => {
      if (document.visibilityState !== "visible") {
        return;
      }
      const asked = new Date().toISOString();
      const news = await ownerToken()
        .then((token) => readYourNews(token, readingIds, polled.current))
        .catch(() => null);
      if (news?.ok) {
        // A check that failed is asked again from the same moment.
        polled.current = asked;
      }
      if (!news?.ok || !news.value.length) {
        setBeat((beat) => beat + 1);
        return;
      }
      // Only the projects that moved, into the same cache every page reads.
      await readReadings(uid, news.value, since, { force: true });
    };
    const timer = window.setInterval(() => void tick(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [uid, readingIds, since]);

  const openAdd = useCallback((words = "") => {
    setAdding(true);
    if (words) {
      setSaid(words);
    }
    window.requestAnimationFrame(() => field.current?.focus());
  }, []);

  const moveToBackBurner = useCallback(
    async (
      { id: projectId, name, status }: YourProject["project"],
      on: boolean,
    ) => {
      const put = (paused: boolean, seen: typeof status) =>
        ownerToken()
          .then((token) => setBackBurner(token, projectId, paused, seen))
          .catch(() => ({ ok: false as const, error: "Couldn’t move it." }));
      const moved = await put(on, status);
      if (!moved.ok) {
        failed(moved.error);
        if ("conflict" in moved && moved.conflict) {
          await load();
        }
        return;
      }
      await load();
      say({
        look: "toast",
        text: on
          ? `${name} is on the back burner.`
          : `${name} is back in the table.`,
        undo: () =>
          void (async () => {
            const back = await put(!on, moved.value.status);
            if (back.ok) {
              await load();
            } else {
              failed(back.error);
            }
          })(),
      });
    },
    [load],
  );

  // One function for the board's life, so its rows only draw when they change.
  const toBackBurner = useCallback(
    (item: YourProject) => void moveToBackBurner(item.project, true),
    [moveToBackBurner],
  );

  // How many times a row's menu moved a project in or out of a team: the
  // Team section reads its own table, so it is read again after each.
  const [teamMoves, setTeamMoves] = useState(0);
  const moveToTeam = useCallback<TeamMove>(
    (item, team, inTeam) => {
      const put = (on: boolean) =>
        clientRequest(
          `/api/teams/${encodeURIComponent(team.id)}/projects/${encodeURIComponent(item.project.id)}`,
          { method: on ? "PUT" : "DELETE" },
        ).then(async () => {
          setTeamMoves((n) => n + 1);
          await load();
        });
      const name = shownName(item.project.name);
      put(inTeam)
        .then(() =>
          say({
            look: "toast",
            text: inTeam
              ? `${name} is shared with ${team.name}. Its people see it.`
              : `${name} is out of ${team.name}. Only its own people see it.`,
            undo: () =>
              void put(!inTeam).catch((error: Error) => failed(error.message)),
          }),
        )
        .catch((error: Error) => failed(error.message));
    },
    [load],
  );

  const intentProjects = useMemo(
    () =>
      (yours.status === "ready" && yours.value ? yours.value.projects : []).map(
        (item) => ({
          id: item.project.id,
          name: item.project.name,
          backBurner: item.project.status === "paused",
        }),
      ),
    [yours],
  );
  const suggestions = useMemo(
    () => suggest(typed, intentProjects),
    [typed, intentProjects],
  );
  const run = useCallback(
    (suggestion: Suggestion | undefined) => {
      if (!suggestion) {
        return;
      }
      const intent = suggestion.intent;
      const previous = view;
      const narrow = (next: RowView, words: string) => {
        setView(next);
        say({
          look: "toast",
          text: words,
          undo: () => setView(previous),
        });
      };
      switch (intent.kind) {
        case "filter":
          setView({ kind: "filter", text: intent.text });
          return;
        case "quiet":
          setTyped("");
          narrow(
            { kind: "quiet", days: intent.days },
            `Showing projects quiet ${intent.days} days or more.`,
          );
          return;
        case "moving":
          setTyped("");
          narrow({ kind: "moving" }, "Showing projects moving this week.");
          return;
        case "connect":
          setTyped("");
          router.push(
            `${SOURCES_TAB}&connect=${intent.service}&project=${encodeURIComponent(intent.project.id)}`,
          );
          return;
        case "backBurner": {
          setTyped("");
          const moving = (
            yours.status === "ready" && yours.value ? yours.value.projects : []
          ).find((p) => p.project.id === intent.project.id);
          if (moving && moving.role !== "owner") {
            failed("Only its owner moves it to the back burner.");
            return;
          }
          if (moving) {
            void moveToBackBurner(moving.project, intent.on);
          }
          return;
        }
        case "open": {
          setTyped("");
          const item = (
            yours.status === "ready" && yours.value ? yours.value.projects : []
          ).find((p) => p.project.id === intent.project.id);
          if (item) {
            router.push(item.project.path);
          }
          return;
        }
        case "peek":
          setTyped("");
          setView({ kind: "all" });
          table.current?.peek(intent.project.id);
          return;
        case "add":
          setTyped("");
          openAdd(intent.text);
          return;
      }
    },
    [view, router, moveToBackBurner, openAdd, yours],
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const words = said.trim();
    if (isAddress(words)) {
      // A repository or a site is read now, not kept as an idea named after
      // its address.
      setReadingAddress(true);
      void addAddress(words).finally(() => setReadingAddress(false));
    } else if (words.length >= 3) {
      void keepIt(words);
    }
  };

  const leaving = useLeaving();
  const all = useMemo(
    () =>
      yours.status === "ready" && yours.value
        ? yours.value.projects.filter((item) => !leaving.has(item.project.id))
        : [],
    [yours, leaving],
  );
  // The back burner (status paused) leaves the main table; its record stays.
  const projects = useMemo(
    () => all.filter((item) => item.project.status !== "paused"),
    [all],
  );
  const backBurner = useMemo(
    () => all.filter((item) => item.project.status === "paused"),
    [all],
  );
  const aheadProjects = useMemo(
    () =>
      projects.map((item) => ({
        id: item.project.id,
        name: shownName(item.project.name),
      })),
    [projects],
  );
  const reading = yours.status === "loading";
  const empty = yours.status === "ready" && all.length === 0;

  // A first sitting: nothing of theirs reads a source yet, so the table
  // would be blanks. The newest project and its one step stand in for it.
  // Its readings decide once held, so a source just added keeps this in
  // place until the table has the charts it read, never a row of blanks.
  // Only your own: a teammate's project is theirs to connect.
  const owned = projects.filter((item) => item.role === "owner");
  const unread =
    owned.length > 0 &&
    owned.every((item) => {
      const held =
        readings.status === "ready"
          ? readings.value[item.project.id]
          : undefined;
      return held
        ? held.connected.length === 0
        : item.project.sources.length === 0;
    });
  // Once a source is added, the step stays to say what it proved until
  // the person moves on to the table.
  const first =
    (landed ? owned.find((item) => item.project.id === landed) : null) ??
    (unread
      ? owned.reduce((newest, item) =>
          (item.since ?? "") > (newest.since ?? "") ? item : newest,
        )
      : null);

  // The action queue: one list across every project, computed from the
  // handoffs and readings above; null until the readings are in. Cheap and
  // pure, so it is worked out each render (the Queue keys on its content).
  const queue =
    readings.status === "ready" && uid && waiting !== undefined
      ? queueOf({
          projects: projects.map((item) => ({
            id: item.project.id,
            name: item.project.name,
            href: item.project.path,
            owner: item.ownerName,
            sources: item.project.sources,
          })),
          readings: readings.value,
          waiting,
          viewerUid: uid,
          now: new Date(),
        })
      : null;

  // The dates coming up across them, between Needs you and the board.
  const ahead = <YourAhead uid={uid} projects={aheadProjects} today={today} />;

  const filter = (
    <CommandField
      value={typed}
      onChange={(next) => {
        setTyped(next);
        if (!next.trim() && view.kind === "filter") {
          setView({ kind: "all" });
        }
      }}
      suggestions={suggestions.map((item, index) => ({
        key: `${index}:${item.label}`,
        label: item.label,
      }))}
      onRun={(index) => run(suggestions[index])}
      label="Filter projects, or type what to do"
      placeholder="Filter projects"
    />
  );
  const open = adding || empty;
  // A first sitting with GitHub connected (nothing yet, or just back from
  // GitHub): your repositories lead, every one shown already ticked, and
  // an idea or a link waits under them.
  const picking =
    open &&
    Boolean(uid) &&
    (empty || add === "github") &&
    repos.status === "ready" &&
    repos.list.length > 0;
  // Nothing yet and your repositories still being read: wait for them, so
  // the ways in don't show and then give way to the list.
  const deciding = empty && Boolean(uid) && repos.status === "loading";
  // Nothing yet and no repositories to pick: one sentence or one link, and
  // the two other ways in under it.
  const starting = empty && !picking;
  const stamp = readings.status === "ready" ? stampOf(readings.value) : null;
  // What they want from Buffalo: asked once of everyone with a project.
  const yourWants = useYourWants(uid);
  const lead = projects[0];
  const from = lead
    ? {
        stage: lead.project.stage,
        readings:
          readings.status === "ready"
            ? readings.value[lead.project.id]
            : undefined,
      }
    : null;
  const askingWants =
    all.length > 0 &&
    yourWants.wants !== null &&
    (yourWants.asking || yourWants.wants.length === 0);

  const words =
    "What you’re building in a sentence, or a repository or site address";
  const checking = readingAddress
    ? "Checking its last twelve weeks. This takes up to half a minute."
    : null;

  return (
    <div className={styles["page"]}>
      {starting && !deciding ? (
        // The same question the page asks signed out, in the same place.
        <PageCover
          title="What are you building?"
          summary="A sentence is enough. Paste a GitHub repository or a site and we check it now. Only you see it until you share it."
        >
          <AskField
            ref={field}
            id="projects-said"
            name="idea"
            label={words}
            action={PROJECTS_PATH}
            onSubmit={submit}
            value={said}
            onChange={(event) => setSaid(event.target.value)}
            placeholder="e.g. a delivery app for Buffalo bakeries"
            data-shell-bar=""
            button={
              <Button
                type="submit"
                size="lg"
                disabled={keeping}
                status={readingAddress ? "pending" : "idle"}
                widest="Checking"
              >
                {readingAddress ? "Checking" : "Start"}
              </Button>
            }
          />
          <p className={styles["startNote"]} role="status">
            {checking}
          </p>
        </PageCover>
      ) : (
        <PageBar
          title="Projects"
          purpose={
            empty
              ? ""
              : "Where each project stands, from what it’s connected to"
          }
          beside={empty ? null : <ProjectsTabs current="board" />}
          stamp={stamp}
          tools={all.length && !phone ? filter : null}
          action={
            empty ? null : (
              <Button
                size="sm"
                aria-expanded={open}
                aria-controls="add-project"
                onClick={() => {
                  setAdding(!open);
                  if (!open) {
                    window.requestAnimationFrame(() => field.current?.focus());
                  }
                }}
              >
                <Icon name="plus" size={16} />
                <span>
                  Start <span className={styles["addWord"]}>a project</span>
                </span>
              </Button>
            )
          }
        />
      )}
      <PageSheet>
        <div className={styles["body"]}>
          {uid ? <TeamJoin /> : null}
          {phone && all.length > PHONE_FILTER_FROM ? filter : null}
          {deciding ? (
            <p className={styles["note"]} role="status">
              Opening your projects…
            </p>
          ) : null}
          {open && !deciding ? (
            <section
              id="add-project"
              className={styles["add"]}
              data-picking={picking ? "" : undefined}
              data-starting={starting ? "" : undefined}
              aria-label="Start a project"
            >
              {picking && repos.status === "ready" ? (
                <section
                  className={styles["pick"]}
                  aria-labelledby="pick-repos"
                >
                  <div className={styles["pickHead"]}>
                    <h2 id="pick-repos" className={styles["pickTitle"]}>
                      Your repositories
                    </h2>
                    <p className={styles["note"]}>
                      Each ticked one becomes its own project, measured from its
                      commits. Untick any that aren’t yours to measure.
                    </p>
                  </div>
                  <RepoPicker
                    candidates={repos.list}
                    startTicked
                    adding={addingRepos}
                    onAdd={(names) => void addRepos(names)}
                  />
                </section>
              ) : null}
              {picking ? (
                <p className={styles["or"]}>Or start from an idea or a link</p>
              ) : null}
              {starting ? null : (
                <>
                  <form className={styles["ask"]} onSubmit={submit}>
                    <Input
                      ref={field}
                      name="said"
                      value={said}
                      onChange={(event) => setSaid(event.target.value)}
                      aria-label={words}
                      placeholder="e.g. a delivery app for Buffalo bakeries"
                      // The shell gives / to this field instead of its filter.
                      data-shell-bar=""
                      maxLength={500}
                      autoComplete="off"
                    />
                    <Button
                      type="submit"
                      disabled={keeping}
                      status={readingAddress ? "pending" : "idle"}
                      widest="Checking"
                    >
                      {readingAddress ? "Checking" : "Start"}
                    </Button>
                    <div
                      className={styles["ways"]}
                      role="group"
                      aria-label="Add from"
                    >
                      {WAYS.filter(
                        (item) =>
                          item.way !== "idea" &&
                          !(picking && item.way === "github"),
                      ).map((item) => (
                        <Button
                          key={item.way}
                          type="button"
                          variant={way === item.way ? "secondary" : "ghost"}
                          size="xs"
                          aria-pressed={way === item.way}
                          aria-label={item.label}
                          onClick={() =>
                            setWay(way === item.way ? null : item.way)
                          }
                        >
                          {item.icon}
                          {item.short}
                        </Button>
                      ))}
                    </div>
                  </form>
                  <p className={styles["startNote"]} role="status">
                    {checking}
                  </p>
                </>
              )}
              {starting && onBring ? (
                <AgentWay
                  wants={yourWants.wants ?? wants}
                  onWants={(next) => {
                    yourWants.keep(next);
                    onWants?.(next);
                  }}
                  onPaste={() => {
                    onWants?.([...(yourWants.wants ?? wants)]);
                    onBring();
                  }}
                />
              ) : null}
              {way !== null ? (
                <div className={styles["import"]}>
                  <ImportPanel
                    signedIn={Boolean(uid)}
                    ready={yours.status === "ready"}
                    repos={repos}
                    adding={addingRepos}
                    onRepos={(names) => void addRepos(names)}
                    github={!picking}
                    focus={way}
                    onAddress={addAddress}
                    onClose={() => setWay(null)}
                  />
                </div>
              ) : null}
            </section>
          ) : null}

          {yours.status === "failed" ? (
            <p className={styles["note"]} role="status">
              {whyFailed(yours.error)}{" "}
              <Button variant="link" size="xs" onClick={() => void load()}>
                Try again
              </Button>
            </p>
          ) : null}
          {reading ? <BoardWaiting uid={uid} /> : null}
          <JoinRequests />
          {first && !adding && projects.length === 1 ? (
            <>
              {/* With nothing waiting, its one step below is the move. */}
              {queue?.length ? <Queue uid={uid} items={queue} /> : null}
              {ahead}
            </>
          ) : null}
          {first && !adding ? (
            <FirstStep
              key={first.project.id}
              item={first}
              onAdded={() => {
                setLanded(first.project.id);
                void load();
              }}
              onDone={() => setLanded(null)}
            />
          ) : null}
          {projects.length > (first && !adding ? 1 : 0) ? (
            <ProjectsTable
              handle={table}
              uid={uid}
              queue={queue}
              ahead={ahead}
              view={view}
              narrowed={
                view.kind === "quiet" || view.kind === "moving" ? (
                  <>
                    {view.kind === "quiet"
                      ? `Showing projects quiet ${view.days} days or more.`
                      : "Showing projects moving this week."}{" "}
                    <Button
                      variant="link"
                      size="xs"
                      onClick={() => setView({ kind: "all" })}
                    >
                      Show all
                    </Button>
                  </>
                ) : null
              }
              since={lookedAt}
              onAdd={() => openAdd()}
              onDelete={(item) => deleteWithUndo(item.project)}
              onBackBurner={toBackBurner}
              onTeam={moveToTeam}
              around={around}
              projects={projects}
              readings={readings}
              onRetry={() =>
                void readMeasures(projects.map((item) => item.project.id))
              }
            />
          ) : null}
          {projectsRead.value?.stopsAt ? (
            <p className={styles["note"]}>
              Only {projectsRead.value.stopsAt} of your projects show here. The
              rest are still saved, and each opens at its own link.
            </p>
          ) : null}
          {askingWants ? (
            <div className={styles["wants"]}>
              <WantsAsk key={String(yourWants.asking)} yours={yourWants} />
            </div>
          ) : null}
          {backBurner.length ? (
            <p className={styles["note"]}>
              Back burner:{" "}
              {backBurner.map((item, index) => (
                <span key={item.project.id}>
                  {index ? ", " : null}
                  <Link href={item.project.path}>{item.project.name}</Link>
                </span>
              ))}
            </p>
          ) : null}
          {all.length && !askingWants && yourWants.wants?.length ? (
            <div className={styles["around"]}>
              <WantsRoute
                key={lead?.project.id}
                yours={yourWants}
                projectId={lead?.project.id ?? null}
                from={from}
                today={today}
                around={around}
              />
            </div>
          ) : all.length || starting ? (
            <AroundYou around={around} className={styles["around"]} />
          ) : null}
          <LastCheckIn steps={waiting?.lastCheckIn ?? []} />
          <Delivered lines={waiting?.delivered ?? []} />
          {uid && !reading ? (
            <Collapsible.Root
              className={styles["team"]}
              defaultOpen={teamInAddress() !== null}
            >
              <Collapsible.Trigger
                render={
                  <Button variant="ghost" className={styles["teamLine"]}>
                    <CaretRight size={12} aria-hidden="true" />
                    Teams
                    <span className={styles["teamNote"]}>
                      Start one, invite people, choose which projects they see
                    </span>
                  </Button>
                }
              />
              <Collapsible.Panel>
                <TeamPanel
                  key={teamMoves}
                  // Only an owner puts a project in a team.
                  projects={all
                    .filter((item) => item.role === "owner")
                    .map((item) => ({
                      id: item.project.id,
                      name: item.project.name,
                    }))}
                />
              </Collapsible.Panel>
            </Collapsible.Root>
          ) : null}
        </div>
      </PageSheet>
    </div>
  );
}
