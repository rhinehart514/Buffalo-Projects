"use client";

import { useState, type ComponentProps, type FormEvent } from "react";

import styles from "./ProjectsDoor.module.css";

import { PageHead } from "@/components/patterns/PageHead";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import type { FundingAnswers } from "@/funding/fit";
import type { Heading } from "@/funding/route";
import { Github } from "@/icons";
import { AgentWay } from "@/profile/projects/AgentWay";
import type { Around } from "@/profile/projects/around";
import { AroundYou } from "@/profile/projects/AroundYou";
import { markKeepHandoff } from "@/profile/projects/keepHandoff";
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
}

/**
 * /projects for whoever is here: signed in, the canvas of your projects;
 * signed out, the door. Bringing projects in is one modal of four steps over
 * either; a link naming repositories (`bring`, what an agent hands back)
 * opens it at their reading.
 */
export function Projects({
  hinted,
  bring,
  heading,
  facts,
  around,
  today,
  wants: givenWants = [],
  ...home
}: {
  hinted: boolean;
  bring: readonly string[];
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
    bring.length ? { start: "reading", repos: bring } : null,
  );
  const close = (kept: boolean) => {
    setOpened(null);
    if (kept) {
      // Kept: Projects reads again with them in it.
      window.location.assign("/projects");
    } else if (bring.length) {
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
}: {
  said?: string;
  /** What they want from Buffalo, picked under the question. */
  wants?: readonly Want[];
  onWants?: (wants: Want[]) => void;
  /** What is open in Buffalo, under the question, so the page never reads empty. */
  around?: Around;
  /** Opens bringing projects in: at the reading when repositories are named. */
  onBring: (repos: readonly string[]) => void;
}) {
  const [said, setSaid] = useState(first);
  const [keeping, setKeeping] = useState<string | null>(null);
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
      setKeeping(words);
    }
  };

  const github = keeping
    ? `/api/auth/github?redirect=${encodeURIComponent(
        `/projects?keep=${encodeURIComponent(keeping)}`,
      )}`
    : null;

  return (
    <div className={styles["page"]}>
      <div className={styles["column"]}>
        {keeping && github ? (
          // The sentence is the headline now; the field it was typed in
          // becomes the one way to keep it.
          <section className={styles["keep"]} aria-label="Keep it">
            <PageHead
              title={keeping}
              summary="Yours with one emailed link. No password, and only you see it."
            />
            <EmailDoorField
              key={keeping}
              intent={{ kind: "keepProject", payload: { said: keeping } }}
              returnTo="/projects"
              submitLabel="Keep"
              sentNote="Open the link and this project is yours."
              size="lg"
              startOpen
            />
            <div className={styles["others"]}>
              <ButtonLink
                href={github}
                onClick={() => markKeepHandoff(keeping)}
                variant="secondary"
                size="sm"
              >
                <Github aria-hidden="true" />
                Keep with GitHub
              </ButtonLink>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setKeeping(null)}
              >
                Change the words
              </Button>
            </div>
          </section>
        ) : (
          <>
            <PageHead
              title="What are you building?"
              summary="A sentence, or a GitHub repository to read. Only you see it until you share it."
            />
            <form className={styles["ask"]} onSubmit={submit}>
              <label htmlFor="projects-said" className="sr-only">
                What you are building in a sentence, or a GitHub repository
              </label>
              <Input
                id="projects-said"
                variant="surface"
                className={styles["said"]}
                name="said"
                value={said}
                onChange={(event) => setSaid(event.target.value)}
                placeholder="A delivery app for Buffalo bakeries"
                maxLength={500}
                autoComplete="off"
              />
              <Button type="submit" size="lg" widest="Start">
                {repos.length ? "Read" : "Start"}
              </Button>
            </form>
            <AgentWay
              wants={wants}
              onWants={onWants}
              onPaste={() => onBring([])}
            />
          </>
        )}
        {around ? (
          <AroundYou
            around={around}
            title="Coming up in Buffalo"
            className={styles["around"]}
          />
        ) : null}
      </div>
    </div>
  );
}
