"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";

import {
  nameProject,
  openInBuffalo,
  readMine,
  saveMine,
  shareLines,
  startProject,
  stopSharing,
} from "./client";
import type { Data } from "./contract";
import { cx } from "./cx";
import type { State, Thing } from "./model/engine";
import { empty } from "./model/engine";
import * as Y from "./model/yes";
import { isBuild, kept, mergeStates, seenBy, withProjects } from "./own";
import {
  savedStateSchema,
  type OwnProject,
  type WholeMine,
} from "./savedContract";
import { App } from "./screens/App";
import type { ShareLink } from "./screens/yesCards";
import { Tap } from "./Tap";

import { say } from "@/components/patterns/Say/say";
import { RocketMark } from "@/icons";
import { ClientRequestError } from "@/services/http/clientRequest";
import { LEFT_IN_BROWSER } from "@/services/http/pagePerson";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

/** What somebody without an account typed, on this device only. */
const HERE = LEFT_IN_BROWSER.wholeApp;
const SAVE_AFTER_MS = 600;
const TRY_AGAIN_MS = 8_000;

function readHere(): State | null {
  try {
    const text = localStorage.getItem(HERE);
    const read = savedStateSchema.safeParse(text ? JSON.parse(text) : null);
    return read.success ? kept(read.data) : null;
  } catch {
    return null;
  }
}

function keepHere(state: State | null) {
  try {
    if (state) {
      localStorage.setItem(HERE, JSON.stringify(state));
    } else {
      localStorage.removeItem(HERE);
    }
  } catch {
    // A full or blocked browser store: it still works until they leave.
  }
}

/** What they typed here before signing in, when there is anything. */
function typedHere(): State | null {
  const here = readHere();
  return here &&
    (here.things.length || here.log.length || Object.keys(here.me).length)
    ? here
    : null;
}

const namesOf = (projects: readonly OwnProject[]) =>
  new Map(projects.map((p) => [p.id, { name: p.name, revision: p.revision }]));

type Setter = Dispatch<SetStateAction<State>>;

/** A no that asking again won't change: 401, 408, 409 and 429 can. */
const isFinal = (error: Error) =>
  error instanceof ClientRequestError &&
  error.status >= 400 &&
  error.status < 500 &&
  ![401, 408, 409, 429].includes(error.status);

const failed = (text: string) =>
  say({ look: "toast", tone: "failed", text, irreversible: true });

/** Which of the things typed the same on the same day this one is. */
const nthOf = (s: State, x: Thing) =>
  s.things
    .filter((y) => y.made === x.made && y.said === x.said)
    .findIndex((y) => y.id === x.id);

/** Keeps every change for one account, one save at a time. */
class Keeper {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private busy = false;
  private stopped = false;
  private last: { s: State; set: Setter } | null = null;
  private revision: number;
  /** What the server holds, as this window last knew it. */
  private base: State;
  private written: string;
  private names: Map<string, { name: string; revision: number }>;
  /** Asked for and refused, so it isn't asked again. */
  private readonly refused = new Set<string>();
  private warned = false;

  constructor(
    mine: WholeMine,
    /** What the app opened with, when nothing in it still needs saving. */
    first: State | null,
    private readonly d: Data,
    private readonly day: string,
  ) {
    this.revision = mine.revision;
    this.base = kept(mine.state);
    this.written = first ? JSON.stringify(first) : "";
    this.names = namesOf(mine.projects);
  }

  change = (s: State, set: Setter) => {
    if (this.stopped) {
      return;
    }
    this.last = { s, set };
    this.again(SAVE_AFTER_MS);
  };

  /** Somebody else is signed in now: what is left must not go to them. */
  stop = () => {
    this.stopped = true;
    clearTimeout(this.timer);
    this.last = null;
  };

  /** Now, for somebody leaving the page. */
  flush = async (leaving = false) => {
    clearTimeout(this.timer);
    if (this.stopped || this.busy || !this.last) {
      return;
    }
    const { s, set } = this.last;
    this.last = null;
    this.busy = true;
    try {
      await this.save(s, set, leaving);
      this.warned = false;
    } catch (error) {
      this.missed(error instanceof Error ? error : new Error("Not kept"), {
        s,
        set,
      });
    } finally {
      this.busy = false;
    }
    if (this.last && !this.warned) {
      this.again(0);
    }
  };

  private again(after: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), after);
  }

  private missed(error: Error, held: { s: State; set: Setter }) {
    if (this.stopped) {
      return;
    }
    logger.error("Keeping what they typed failed", error);
    if (isFinal(error)) {
      failed(
        error instanceof ClientRequestError && error.status === 400
          ? "That’s more than we can keep. Take something off your list."
          : "That isn’t saved. Reload the page to try again.",
      );
      return;
    }
    this.last ??= held;
    this.again(TRY_AGAIN_MS);
    if (!this.warned) {
      this.warned = true;
      failed("That isn’t saved yet. Still trying.");
    }
  }

  private async save(s: State, set: Setter, leaving: boolean) {
    const text = JSON.stringify(s);
    if (text !== this.written) {
      try {
        this.revision = (await saveMine(this.revision, s, leaving)).revision;
      } catch (error) {
        if (error instanceof ClientRequestError && error.status === 409) {
          await this.join(set);
          return;
        }
        throw error;
      }
      this.written = text;
      this.base = s;
      // Safe in the account now, so this device's own copy can go.
      keepHere(null);
    }
    for (const x of s.things) {
      if (this.stopped) {
        return;
      }
      if (isBuild(x)) {
        await (x.project
          ? this.rename(x, x.project)
          : this.start(x, nthOf(s, x), set));
      }
    }
  }

  /** Another window saved first: take what it kept, and keep what only this one has. */
  private async join(set: Setter) {
    const mine = await readMine();
    if (this.stopped) {
      return;
    }
    const { base, names: was } = this;
    const theirs = kept(mine.state);
    this.revision = mine.revision;
    this.base = theirs;
    this.written = "";
    this.names = namesOf(mine.projects);
    // Anything waiting was made before the two were put together.
    this.last = null;
    clearTimeout(this.timer);
    set((a) => {
      // A name typed here and not sent yet isn't undone by the old one.
      const projects = mine.projects.map((p) => {
        const old = was.get(p.id)?.name;
        const here = a.things.find((x) => x.project === p.id)?.name;
        return here && old === p.name && here !== old
          ? { ...p, name: here }
          : p;
      });
      const next = withProjects(
        mergeStates(base, a, theirs),
        projects,
        this.d,
        this.day,
      );
      Y.hear(seenBy(next, projects));
      return next;
    });
  }

  /** What they're building is a real project, private to them. */
  private async start(x: Thing, nth: number, set: Setter) {
    const key = `${x.made}/${x.said}/${nth}`;
    if (this.refused.has(key)) {
      return;
    }
    try {
      const project = await startProject(x, nth);
      if (this.stopped) {
        return;
      }
      if (!this.names.has(project.id)) {
        this.names.set(project.id, { name: project.name, revision: 1 });
      }
      set((a) => {
        const at = a.things.findIndex(
          (y) => !y.project && y.made === x.made && y.said === x.said,
        );
        if (at < 0) {
          // Taken off while it was being made, so it stays off.
          return a.things.some((y) => y.project === project.id) ||
            a.hid?.includes(project.id)
            ? a
            : { ...a, hid: [...(a.hid ?? []), project.id] };
        }
        return {
          ...a,
          hid: a.hid?.filter((id) => id !== project.id),
          things: a.things.map((y, i) =>
            i === at
              ? {
                  ...y,
                  project: project.id,
                  name: y.name === x.name ? project.name : y.name,
                }
              : y,
          ),
        };
      });
    } catch (error) {
      this.refuse(error instanceof Error ? error : new Error("No"), key);
    }
  }

  /** Under the name they gave it. */
  private async rename(x: Thing, id: string) {
    const known = this.names.get(id);
    const name = x.name.trim().slice(0, 120);
    const key = `${id}/${name}`;
    if (!known || !name || known.name === name || this.refused.has(key)) {
      return;
    }
    try {
      this.names.set(id, await this.nameAt(id, name, known));
    } catch (error) {
      this.refuse(error instanceof Error ? error : new Error("No"), key);
    }
  }

  /** Its own page or a tool may have moved the project on since it was read. */
  private async nameAt(
    id: string,
    name: string,
    known: { readonly name: string; readonly revision: number },
  ) {
    try {
      return await nameProject(id, name, known.revision);
    } catch (error) {
      if (!(error instanceof ClientRequestError) || error.status !== 409) {
        throw error;
      }
      const { projects } = await readMine();
      const now = projects.find((p) => p.id === id);
      if (!now) {
        throw error;
      }
      if (now.name !== known.name && now.name !== name) {
        // Renamed somewhere else meanwhile: that name isn't this one's to undo.
        this.refused.add(`${id}/${name}`);
        failed(
          `It was renamed “${now.name}” somewhere else, so “${name}” wasn’t saved. Change the name again to replace it.`,
        );
        return { name: now.name, revision: now.revision };
      }
      return nameProject(id, name, now.revision);
    }
  }

  private refuse(error: Error, key: string) {
    if (!isFinal(error)) {
      throw error;
    }
    this.refused.add(key);
    logger.error("Keeping its project failed", error);
    failed(error.message);
  }
}

const share: ShareLink = {
  make: async (t, lines, until) => {
    if (!t.project) {
      throw new Error("Still being saved. Try again in a moment.");
    }
    return shareLines(t.project, lines.join("\n"), until);
  },
  stop: async (t, token) => {
    if (t.project) {
      await stopSharing(t.project, token);
    }
  },
};

interface Ready {
  d: Data;
  day: string;
  first: State;
  save: (s: State, set: Setter) => void;
  uid: string | null;
}

/**
 * Opens home's working screens: who they are, what they kept, and what's open
 * in Buffalo. With an account it is kept there; without one, on this device.
 */
export function Door({
  at,
  said = null,
}: {
  /** The screen the address names: "today", "jobs", "mine-t1". */
  at: string;
  /** What they just said on home. */
  said?: string | null;
}) {
  const known = useAuthStore((state) => state.initialized && !state.loading);
  const initialize = useAuthStore((state) => state.initialize);
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const [ready, setReady] = useState<Ready | null>(null);
  const [failedTo, setFailedTo] = useState(false);
  const [tries, setTries] = useState(0);
  const keeper = useRef<Keeper | null>(null);

  useEffect(() => void initialize(), [initialize]);

  // First, so it runs before the keeper is stopped: going back to the front
  // sends what the last moment changed.
  useEffect(() => () => void keeper.current?.flush(true), []);

  /** Loads for whoever is signed in; the returned stop drops a late answer. */
  const open = useCallback(() => {
    let left = false;
    setFailedTo(false);
    const load = async (): Promise<Ready | null> => {
      if (!uid) {
        const { d, today } = await openInBuffalo();
        const first = readHere() ?? kept(null);
        return { d, day: today, first, save: keepHere, uid };
      }
      const [{ d, today }, mine] = await Promise.all([
        openInBuffalo(),
        readMine(),
      ]);
      if (left) {
        return null;
      }
      const here = typedHere();
      const held = kept(mine.state);
      const first = withProjects(
        here ? mergeStates(empty(), here, held) : held,
        mine.projects,
        d,
        today,
      );
      Y.hear(seenBy(first, mine.projects));
      keeper.current = new Keeper(mine, here ? null : first, d, today);
      return { d, day: today, first, save: keeper.current.change, uid };
    };
    load().then(
      (next) => {
        if (!left && next) {
          setReady(next);
        }
      },
      (error: Error) => {
        if (!left) {
          logger.error("Home’s working screens didn’t load", error);
          setFailedTo(true);
        }
      },
    );
    return () => {
      left = true;
      keeper.current?.stop();
      keeper.current = null;
    };
  }, [uid]);

  useEffect(() => (known ? open() : undefined), [known, open, tries]);

  useEffect(() => {
    const leave = () => void keeper.current?.flush(true);
    // A phone often closes a page it has only hidden, with no other word.
    const hide = () => {
      if (document.visibilityState === "hidden") {
        leave();
      }
    };
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);

  return (
    <div className={cx("whole")} id="whole" data-page-sheet="" data-working="">
      {ready && ready.uid === uid ? (
        <App
          key={uid ?? "here"}
          d={ready.d}
          day={ready.day}
          first={ready.first}
          save={ready.save}
          at={at}
          said={said}
          share={uid ? share : null}
        />
      ) : (
        <div className={cx("boot")} role="status">
          {failedTo ? (
            <>
              <p>It didn’t load.</p>
              <Tap look="btn" onClick={() => setTries((n) => n + 1)}>
                Try again
              </Tap>
            </>
          ) : (
            <>
              <RocketMark s={44} />
              <span className="sr-only">Opening</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
