"use client";

import { useState, type ComponentProps, type FormEvent } from "react";

import styles from "./ProjectsDoor.module.css";

import { PageHead } from "@/components/patterns/PageHead";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { Github } from "@/icons";
import { landmarkPhoto } from "@/places/photos";
import { PlaceBand } from "@/places/PlaceBand";
import { markKeepHandoff } from "@/profile/projects/keepHandoff";
import { ProjectsHome } from "@/profile/projects/ProjectsHome";
import { useAuthStore } from "@/stores/authStore";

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
            <p className={styles["aside"]}>
              <Button variant="link" size="xs" onClick={() => setKeeping(null)}>
                Change the words
              </Button>
              <span aria-hidden="true">·</span>
              <ButtonLink
                href={github}
                onClick={() => markKeepHandoff(keeping)}
                variant="link"
                size="xs"
              >
                <Github aria-hidden="true" />
                Keep with GitHub
              </ButtonLink>
            </p>
          </section>
        ) : (
          <>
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
                onChange={(event) => setSaid(event.target.value)}
                placeholder="A delivery app for Buffalo bakeries…"
                maxLength={500}
                autoComplete="off"
              />
              <Button type="submit" size="lg">
                Start
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
