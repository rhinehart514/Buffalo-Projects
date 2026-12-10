"use client";

import { useEffect, useState } from "react";

import {
  answerJoinAsk,
  askToJoinByLink,
  joinState,
  projectPeople,
} from "./ownerActions";
import { ownerToken } from "./ownerClient";
import styles from "./Record.module.css";

import { say } from "@/components/patterns/Say/say";
import { Button, ButtonLink } from "@/components/ui/Button";
import { getIdToken } from "@/lib/http/getIdToken";
import type { JoinAsk, JoinState, ProjectPerson } from "@/projectRecord/joins";

function failed(text: string) {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}

/**
 * Who is on the project, and who asked to join it from its link. An owner
 * answers each ask in place; yes makes them an equal owner.
 */
export function ProjectPeople({ projectId }: { projectId: string }) {
  const [people, setPeople] = useState<readonly ProjectPerson[]>([]);
  const [asks, setAsks] = useState<readonly JoinAsk[]>([]);

  useEffect(() => {
    let live = true;
    void ownerToken()
      .then((token) => projectPeople(token, projectId))
      .then((result) => {
        if (live && result.ok) {
          setPeople(result.value.people);
          setAsks(result.value.asks);
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [projectId]);

  async function answer(ask: JoinAsk, yes: boolean) {
    setAsks((current) => current.filter((a) => a.uid !== ask.uid));
    const result = await answerJoinAsk(
      await ownerToken(),
      projectId,
      ask.uid,
      yes,
    ).catch(() => ({ ok: false as const, error: "Couldn’t answer that." }));
    if (!result.ok) {
      setAsks((current) => [...current, ask]);
      failed(result.error);
      return;
    }
    if (result.value === "joined") {
      setPeople((current) => [
        ...current,
        { uid: ask.uid, name: ask.name, photo: ask.photo, you: false },
      ]);
    }
    say({
      look: "toast",
      tone: "done",
      text:
        result.value === "joined"
          ? `${ask.name} is on it`
          : `${ask.name} wasn’t added`,
      irreversible: true,
    });
  }

  return (
    <div className={styles["badge"]}>
      <p className={styles["quiet"]}>
        {people.map((p) => (p.you ? "You" : p.name)).join(", ") || "You"}
      </p>
      {asks.map((ask) => (
        <span key={ask.uid} className={styles["ownerCell"]}>
          <span>{ask.name} works on this</span>
          <Button size="sm" onClick={() => void answer(ask, true)}>
            Add
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void answer(ask, false)}
          >
            Not now
          </Button>
        </span>
      ))}
      {asks.length === 0 ? (
        <p className={styles["quiet"]}>
          Send the project’s link to whoever works on it. They join when you say
          yes.
        </p>
      ) : null}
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
          href={`/api/auth/github?redirect=${encodeURIComponent(`/s/${link}`)}`}
        >
          Continue with GitHub to join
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
