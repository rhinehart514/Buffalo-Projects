"use client";

import {
  useCallback,
  useEffect,
  useState,
  type ComponentProps,
  type FormEvent,
} from "react";

import styles from "./ProjectsDoor.module.css";

import { type Want, WANTS } from "@/builders/wants";
import { PageHead } from "@/components/patterns/PageHead";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { FundingAnswers } from "@/funding/fit";
import type { Heading } from "@/funding/route";
import { X } from "@/icons";
import { PROJECTS_PATH } from "@/lib/pagePaths";
import type { AroundItem } from "@/listings/item";
import { PerPerson } from "@/profile/PerPerson";
import { AgentWay } from "@/profile/projects/AgentWay";
import type { Around } from "@/profile/projects/around";
import { AroundYou } from "@/profile/projects/AroundYou";
import { Onboarding, type OnboardingStep } from "@/profile/projects/Onboarding";
import { ProjectsHome } from "@/profile/projects/ProjectsHome";
import { stashWants } from "@/profile/projects/Wants";
import { withPicks } from "@/projectRecord/added";
import { bringList, repoFullName } from "@/projectRecord/repoName";
import { useAuthStore } from "@/stores/authStore";
import { weekApi } from "@/week/weekApi";

/**
 * Whether to show the door: once auth has read, whether anyone is signed in;
 * before that, the session cookie's hint, so an owner never sees it flash.
 */
export function showsDoor({
  initialized,
  uid,
  hinted,
}: {
  initialized: boolean;
  uid: string | null;
  hinted: boolean;
}): boolean {
  return initialized ? uid === null : !hinted;
}

interface Opened {
  readonly start: OnboardingStep;
  readonly repos: readonly string[];
  /** Started from a sentence instead of repositories. */
  readonly said?: string;
}

/**
 * /projects for whoever is here: signed in, the canvas of your projects;
 * signed out, the door. Starting a project is one modal over either; a link
 * naming repositories (`bring`, what an agent hands back) opens it at their
 * twelve weeks, and a sentence (`idea`) right after them.
 */
export function Projects(props: ComponentProps<typeof YourProjects>) {
  return (
    <PerPerson>
      <YourProjects {...props} />
    </PerPerson>
  );
}

function YourProjects({
  hinted,
  bring,
  idea = "",
  heading,
  facts,
  around,
  today,
  wants: givenWants = [],
  picks: givenPicks = [],
  ...home
}: {
  hinted: boolean;
  bring: readonly string[];
  /** A sentence carried through sign-in (`idea=`): the start opens on it. */
  idea?: string;
  heading: Heading | null;
  facts: FundingAnswers;
  around: Around;
  today: string;
  /** What the link says they want from Buffalo (`want=funding,jobs`). */
  wants?: readonly Want[];
  /** What was picked on the way in (`with=`): the start opens with it in it. */
  picks?: readonly AroundItem[];
} & Omit<ComponentProps<typeof ProjectsHome>, "around" | "wants" | "onWants">) {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  const [wants, setWants] = useState<readonly Want[]>(givenWants);
  const [picks, setPicks] = useState(givenPicks);
  const unpick = useCallback((path: string) => {
    setPicks((current) => {
      const left = current.filter((each) => each.path !== path);
      // The address keeps step, so signing in from here carries the same ones.
      window.history.replaceState(
        null,
        "",
        withPicks(
          PROJECTS_PATH,
          left.map((each) => each.path),
        ),
      );
      return left;
    });
  }, []);
  // Signed in, what they already saved is where the start begins: it never
  // asks again. The start waits for the read so it opens with them in it.
  const [savedRead, setSavedRead] = useState(false);
  useEffect(() => {
    if (!uid) {
      return;
    }
    let live = true;
    void weekApi
      .wants()
      .catch(() => [] as Want[])
      .then((saved) => {
        if (live) {
          // Added to what the link or the door said, so keeping never drops
          // one they saved before.
          setWants((current) =>
            WANTS.filter((w) => current.includes(w) || saved.includes(w)),
          );
          setSavedRead(true);
        }
      });
    return () => {
      live = false;
    };
  }, [uid]);
  // Nothing else on this page reads auth for a visitor with no session, so
  // only a session's hint is worth waiting for, and it is read here.
  const initialize = useAuthStore((state) => state.initialize);
  useEffect(() => {
    if (hinted && !initialized) {
      void initialize();
    }
  }, [hinted, initialized, initialize]);
  const ready = uid === null ? initialized || !hinted : savedRead;
  const pick = (next: Want[]) => {
    setWants(next);
    // Kept in this browser so every way of signing in carries it.
    stashWants(next);
  };
  const [opened, setOpened] = useState<Opened | null>(
    bring.length
      ? { start: "reading", repos: bring }
      : idea.length >= 3
        ? { start: "keep", repos: [], said: idea }
        : null,
  );
  const startSaid = (said: string) =>
    setOpened({ start: "keep", repos: [], said });
  const close = (kept: boolean, path = PROJECTS_PATH) => {
    setOpened(null);
    if (kept) {
      // Kept: Projects, or the one project, reads again with them in it.
      window.location.assign(path);
    } else if (bring.length || idea) {
      window.history.replaceState(
        null,
        "",
        withPicks(
          PROJECTS_PATH,
          picks.map((each) => each.path),
        ),
      );
    }
  };
  return (
    <>
      {/* Picked something: the door, signed in or not, until it is started. */}
      {picks.length || showsDoor({ initialized, uid, hinted }) ? (
        <ProjectsDoor
          said={idea || bring.join(" ") || home.start || home.keep}
          picks={picks}
          onUnpick={unpick}
          around={around}
          wants={wants}
          onWants={pick}
          onBring={(repos) =>
            setOpened({ start: repos.length ? "reading" : "agent", repos })
          }
          onSaid={startSaid}
        />
      ) : (
        <ProjectsHome
          {...home}
          around={around}
          today={today}
          wants={wants}
          onWants={setWants}
          onBring={() => setOpened({ start: "agent", repos: [] })}
        />
      )}
      {opened && ready ? (
        <Onboarding
          start={opened.start}
          repos={opened.repos}
          said={opened.said ?? ""}
          heading={heading}
          facts={facts}
          wants={wants}
          linkWants={givenWants}
          picks={picks}
          around={around}
          today={today}
          onClose={close}
        />
      ) : null}
    </>
  );
}

export function ProjectsDoor({
  said: first = "",
  picks = [],
  onUnpick = () => undefined,
  around,
  wants = [],
  onWants = () => undefined,
  onBring,
  onSaid,
}: {
  said?: string;
  /** What the new project starts with, each taken off here. */
  picks?: readonly AroundItem[];
  onUnpick?: (path: string) => void;
  /** What they want from Buffalo, picked under the question. */
  wants?: readonly Want[];
  onWants?: (wants: Want[]) => void;
  /** What is open in Buffalo, under the question, so the page never reads empty. */
  around?: Around;
  /** Opens the start: at the twelve weeks when repositories are named. */
  onBring: (repos: readonly string[]) => void;
  /** Opens the same start for a sentence: no email until keep. */
  onSaid: (said: string) => void;
}) {
  const [said, setSaid] = useState(first);
  // Repositories typed here (and nothing else) open their reading; anything
  // else is an idea, so "an a/b testing tool" stays a sentence.
  const words = said
    .trim()
    .split(/[\s,]+/u)
    .filter(Boolean);
  const repos =
    words.length && words.every((word) => repoFullName(word))
      ? bringList(said)
      : [];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const words = said.trim();
    if (repos.length) {
      onBring(repos);
    } else if (words.length >= 3) {
      onSaid(words);
    }
  };

  return (
    <div className={styles["page"]}>
      <div className={styles["column"]}>
        <PageHead
          title="What are you building?"
          summary="A sentence, or a GitHub repository to check. Only you see it until you share it."
        />
        <form className={styles["ask"]} onSubmit={submit}>
          <label htmlFor="projects-said" className="sr-only">
            What you are building in a sentence, or a GitHub repository
          </label>
          <Input
            id="projects-said"
            variant="surface"
            className={styles["said"]}
            // Before the page's script runs, Start is a plain form: named
            // "idea", it lands on /projects?idea=…, which opens on the
            // sentence instead of dropping it.
            name="idea"
            value={said}
            onChange={(event) => setSaid(event.target.value)}
            placeholder="e.g. a delivery app for Buffalo bakeries"
            maxLength={500}
            autoComplete="off"
          />
          <Button type="submit" size="lg" widest="Start">
            {repos.length ? "Check" : "Start"}
          </Button>
        </form>
        {picks.length ? (
          <section
            aria-labelledby="starts-with"
            className={styles["startsWith"]}
          >
            <h2 id="starts-with">Starts with</h2>
            <ul>
              {picks.map((item) => (
                <li key={item.path}>
                  <span className={styles["pick"]}>
                    <b>{item.title}</b>
                    <span>{item.organization}</span>
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Take off ${item.title}`}
                    onClick={() => onUnpick(item.path)}
                  >
                    <X size={14} aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <AgentWay wants={wants} onWants={onWants} onPaste={() => onBring([])} />
        {around && !picks.length ? (
          <AroundYou around={around} className={styles["around"]} />
        ) : null}
      </div>
    </div>
  );
}
