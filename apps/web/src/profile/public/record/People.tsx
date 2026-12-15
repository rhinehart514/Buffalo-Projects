"use client";

import { useEffect, useState } from "react";

import {
  askToJoinByLink,
  joinState,
  projectPeople,
} from "./ownerActions";
import { ownerToken } from "./ownerClient";
import styles from "./Record.module.css";

import { say } from "@/components/patterns/Say/say";
import { Button, ButtonLink } from "@/components/ui/Button";
import { getIdToken } from "@/lib/http/getIdToken";
import type { JoinState, ProjectPerson } from "@/projectRecord/joins";

function failed(text: string) {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}

/**
 * Who is on the project. Whoever asked to join from its link is answered in
 * its Share panel (`SharePanel`), the one place requests are answered.
 */
export function ProjectPeople({ projectId }: { projectId: string }) {
  const [people, setPeople] = useState<readonly ProjectPerson[]>([]);

  useEffect(() => {
    let live = true;
    void ownerToken()
      .then((token) => projectPeople(token, projectId))
      .then((result) => {
        if (live && result.ok) {
          setPeople(result.value.people);
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [projectId]);

  return (
    <div className={styles["badge"]}>
      <p className={styles["quiet"]}>
        {people.map((p) => (p.you ? "You" : p.name)).join(", ") || "You"}
      </p>
      <p className={styles["quiet"]}>
        Send its link to whoever works on it. They join when you say yes.
      </p>
    </div>
  );
}

const SAYS: Record<JoinState, string> = {
  on: "You’re on this project. It’s in your projects.",
  asked: "Asked. You’re on it once someone on the project says yes.",
  "can-ask": "",
};

/** On a project someone sent you: say you work on it, and they say yes. */
export function JoinFromLink({ link }: { link: string }) {
  const [state, setState] = useState<JoinState | "signed-out" | null>(null);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    let live = true;
    void getIdToken()
      .then((token) =>
        token
          ? joinState(token, link).then((result) =>
              result.ok ? result.value : null,
            )
          : ("signed-out" as const),
      )
      .then((next) => {
        if (live) {
          setState(next);
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [link]);

  async function ask() {
    setWorking(true);
    const result = await askToJoinByLink(await ownerToken(), link).catch(
      () => ({ ok: false as const, error: "Couldn’t ask. Try again." }),
    );
    setWorking(false);
    if (!result.ok) {
      failed(result.error);
      return;
    }
    setState(result.value);
  }

  if (state === null) {
    return null;
  }
  if (state === "signed-out") {
    return (
      <div className={styles["badge"]}>
        <p className={styles["quiet"]}>Work on this project?</p>
        <ButtonLink
          variant="secondary"
          size="sm"
          href={`/signin?redirect=${encodeURIComponent(`/s/${link}`)}`}
        >
          Sign in to join
        </ButtonLink>
      </div>
    );
  }
  return (
    <div className={styles["badge"]}>
      {state === "can-ask" ? (
        <Button
          variant="secondary"
          size="sm"
          disabled={working}
          onClick={() => void ask()}
        >
          I work on this
        </Button>
      ) : (
        <p className={styles["quiet"]}>{SAYS[state]}</p>
      )}
    </div>
  );
}
