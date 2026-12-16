"use client";

import { useState, type ComponentProps, type FormEvent } from "react";

import styles from "./ProjectsDoor.module.css";

import { PageHead } from "@/components/patterns/PageHead";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { FundingAnswers } from "@/funding/fit";
import type { Heading } from "@/funding/route";
import { AgentWay } from "@/profile/projects/AgentWay";
import type { Around } from "@/profile/projects/around";
import { AroundYou } from "@/profile/projects/AroundYou";
import { Onboarding, type OnboardingStep } from "@/profile/projects/Onboarding";
import { ProjectsHome } from "@/profile/projects/ProjectsHome";
import { stashWants } from "@/profile/projects/Wants";
import { bringList, repoFullName } from "@/projectRecord/repoName";
import { useAuthStore } from "@/stores/authStore";
import type { Want } from "@/week/wants";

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
export function Projects({
  hinted,
  bring,
  idea = "",
  heading,
  facts,
  around,
  today,
  wants: givenWants = [],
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
} & Omit<ComponentProps<typeof ProjectsHome>, "around" | "wants" | "onWants">) {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  const [wants, setWants] = useState<readonly Want[]>(givenWants);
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
  const close = (kept: boolean) => {
    setOpened(null);
    if (kept) {
      // Kept: Projects reads again with them in it.
      window.location.assign("/projects");
    } else if (bring.length || idea) {
      window.history.replaceState(null, "", "/projects");
    }
  };
  return (
    <>
      {showsDoor({ initialized, uid, hinted }) ? (
        <ProjectsDoor
          said={home.start || home.keep}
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
      {opened ? (
        <Onboarding
          start={opened.start}
          repos={opened.repos}
          said={opened.said ?? ""}
          heading={heading}
          facts={facts}
          wants={wants}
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
  around,
  wants = [],
  onWants = () => undefined,
  onBring,
  onSaid,
}: {
  said?: string;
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
        <AgentWay wants={wants} onWants={onWants} onPaste={() => onBring([])} />
        {around ? (
          <AroundYou around={around} className={styles["around"]} />
        ) : null}
      </div>
    </div>
  );
}
