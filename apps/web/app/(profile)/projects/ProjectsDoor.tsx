"use client";

import { useState, type ComponentProps, type FormEvent } from "react";

import styles from "./ProjectsDoor.module.css";

import { PageHead } from "@/components/patterns/PageHead";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Plate } from "@/components/ui/Plate";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import type { FundingAnswers } from "@/funding/fit";
import type { Heading } from "@/funding/route";
import { Github } from "@/icons";
import { landmarkPhoto } from "@/places/photos";
import { PlaceBand } from "@/places/PlaceBand";
import type { Around } from "@/profile/projects/around";
import { markKeepHandoff } from "@/profile/projects/keepHandoff";
import { Onboarding, type OnboardingStep } from "@/profile/projects/Onboarding";
import { ProjectsHome } from "@/profile/projects/ProjectsHome";
import { bringList, repoFullName } from "@/projectRecord/repoName";
import { useAuthStore } from "@/stores/authStore";

/** Each one is something a kept project does today, read from its code. */
const FACTS = [
  {
    label: "Read, not typed",
    text: "Days worked, pace, what went live and agent help, from the repo’s own history.",
  },
  {
    label: "Around you",
    text: "Funding deadlines and Tuesday nights in Buffalo, each from its own page.",
  },
  {
    label: "Yours",
    text: "Nobody sees it until you share it, and you can delete it any time.",
  },
] as const;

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
  ...home
}: {
  hinted: boolean;
  bring: readonly string[];
  heading: Heading | null;
  facts: FundingAnswers;
  around: Around;
  today: string;
} & Omit<ComponentProps<typeof ProjectsHome>, "around">) {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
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
          onBring={(repos) =>
            setOpened({ start: repos.length ? "reading" : "agent", repos })
          }
        />
      ) : (
        <ProjectsHome {...home} around={around} />
      )}
      {opened ? (
        <Onboarding
          start={opened.start}
          repos={opened.repos}
          heading={heading}
          facts={facts}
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
  onBring,
}: {
  said?: string;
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
      <PlaceBand photo={landmarkPhoto("grain-elevators")} size="cover" />
      <div className={styles["column"]}>
        <PageHead
          title="Bring what you’re building"
          summary="Your agent names your repositories. We read their last twelve weeks from GitHub and set them beside what’s open in Buffalo. Nothing typed, nothing kept until you say so."
        />
        <div className={styles["bring"]}>
          <Button size="lg" onClick={() => onBring([])}>
            Bring your projects
          </Button>
          <p className={styles["bringNote"]}>
            Three steps, about a minute: give your agent one line, see your
            twelve weeks, keep them.
          </p>
        </div>
        <p className={styles["or"]}>
          <span>or type it here</span>
        </p>
        <form className={styles["ask"]} onSubmit={submit}>
          <label htmlFor="projects-said" className="sr-only">
            A GitHub repository, or what you are building in a sentence
          </label>
          <Input
            id="projects-said"
            variant="surface"
            className={styles["said"]}
            name="said"
            value={said}
            onChange={(event) => {
              setSaid(event.target.value);
              if (keeping !== null) {
                setKeeping(null);
              }
            }}
            placeholder="github.com/you/repo, or an idea in a sentence"
            maxLength={500}
            autoComplete="off"
          />
          <Button type="submit" size="lg" widest="Start">
            {repos.length ? "Read" : "Start"}
          </Button>
        </form>
        {keeping && github ? (
          <section className={styles["keep"]} aria-label="Keep it">
            <p className={styles["keepLine"]}>
              Keep it with your email. Open the link we send and it’s your
              project.
            </p>
            <EmailDoorField
              key={keeping}
              intent={{ kind: "keepProject", payload: { said: keeping } }}
              returnTo="/projects"
              submitLabel="Keep"
              sentNote="Open the link and this project is yours."
              size="lg"
              startOpen
            />
            <ButtonLink
              href={github}
              onClick={() => markKeepHandoff(keeping)}
              variant="ghost"
              size="sm"
              className={styles["github"]}
            >
              <Github aria-hidden="true" />
              Keep with GitHub instead
            </ButtonLink>
          </section>
        ) : null}
        <ul className={styles["facts"]} aria-label="What a project holds">
          {FACTS.map((fact) => (
            <Plate as="li" key={fact.label} padding="sm">
              <p className={styles["factLabel"]}>{fact.label}</p>
              <p className={styles["factText"]}>{fact.text}</p>
            </Plate>
          ))}
        </ul>
      </div>
    </div>
  );
}
