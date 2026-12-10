"use client";

import { useState, type ComponentProps, type FormEvent } from "react";

import styles from "./ProjectsDoor.module.css";

import { PageHead } from "@/components/patterns/PageHead";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Plate } from "@/components/ui/Plate";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { Github } from "@/icons";
import { landmarkPhoto } from "@/places/photos";
import { PlaceBand } from "@/places/PlaceBand";
import { markKeepHandoff } from "@/profile/projects/keepHandoff";
import { ProjectsHome } from "@/profile/projects/ProjectsHome";
import { useAuthStore } from "@/stores/authStore";

/** Each one is something a kept project does today, read from its code. */
const FACTS = [
  {
    label: "Deadlines",
    text: "Programs that match, counted down from their own pages.",
  },
  {
    label: "Team board",
    text: "Who’s on it and what’s next, edited in place.",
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

/**
 * /projects for whoever is here. Signed in, the canvas of your projects.
 * Signed out, one question over the grain elevators: the sentence typed here
 * becomes the project the moment the emailed link is opened.
 */
export function Projects({
  hinted,
  ...home
}: { hinted: boolean } & ComponentProps<typeof ProjectsHome>) {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  return showsDoor({ initialized, uid, hinted }) ? (
    <ProjectsDoor said={home.start || home.keep} />
  ) : (
    <ProjectsHome {...home} />
  );
}

export function ProjectsDoor({ said: first = "" }: { said?: string }) {
  const [said, setSaid] = useState(first);
  const [keeping, setKeeping] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const words = said.trim();
    if (words.length >= 3) {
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
          title="What are you building?"
          summary="One sentence starts a project. It stays private until you share it."
        />
        <form className={styles["ask"]} onSubmit={submit}>
          <label htmlFor="projects-said" className="sr-only">
            What are you building, in a sentence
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
            placeholder="A delivery app for Buffalo bakeries…"
            maxLength={500}
            autoComplete="off"
          />
          <Button type="submit" size="lg">
            Start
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
