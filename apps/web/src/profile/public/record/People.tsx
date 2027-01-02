"use client";

import { useEffect, useState } from "react";

import {
  askToJoinByLink,
  joinState,
  projectPeople,
  takeOffProject,
} from "./ownerActions";
import { ownerToken } from "./ownerClient";
import styles from "./Record.module.css";

import { say } from "@/components/patterns/Say/say";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import type { JoinState, ProjectPerson } from "@/projectRecord/joins";
import { getIdToken } from "@/services/http/getIdToken";

function failed(text: string) {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}

/**
 * Who is on the project. Whoever started it takes someone off; anyone else
 * leaves. Whoever asked to join from its link is answered in its Share panel
 * (`SharePanel`), the one place requests are answered.
 */
export function ProjectPeople({
  projectId,
  name,
  onLeft,
  onTakenOff,
}: {
  projectId: string;
  name: string;
  /** You left it: this page isn't yours to read now. */
  onLeft: () => void;
  /** Someone is off it, and any link they sent with them. */
  onTakenOff: () => void;
}) {
  const [people, setPeople] = useState<readonly ProjectPerson[]>([]);
  const [working, setWorking] = useState(false);
  const [reads, setReads] = useState(0);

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
  }, [projectId, reads]);

  async function takeOff(person: ProjectPerson) {
    setWorking(true);
    const result = await ownerToken()
      .then((token) => takeOffProject(token, projectId, person.uid))
      .catch(() => ({
        ok: false as const,
        error: person.you ? "Couldn’t leave it." : "Couldn’t take them off.",
      }));
    setWorking(false);
    if (!result.ok) {
      failed(result.error);
      return;
    }
    say({
      look: "toast",
      tone: "done",
      text: person.you ? `You left ${name}` : `${person.name} is off ${name}`,
      ...((result.value.leftTeam || result.value.linkOn) && {
        detail: [
          result.value.leftTeam &&
            "It’s out of their team too, with anyone that team had put on it.",
          result.value.linkOn &&
            "Its link is on, so anyone who has it can still read that.",
        ]
          .filter(Boolean)
          .join(" "),
      }),
      irreversible: true,
    });
    if (person.you) {
      onLeft();
      return;
    }
    onTakenOff();
    setPeople((current) => current.filter((each) => each.uid !== person.uid));
    if (result.value.leftTeam) {
      setReads((count) => count + 1);
    }
  }

  const starter = people.find((person) => person.starter);
  const several = people.length > 1;
  return (
    <div className={styles["badge"]}>
      {several ? (
        <ul className={styles["people"]} aria-label="People on it">
          {people.map((person) => (
            <li key={person.uid}>
              <span>
                {person.you ? "You" : person.name}
                {person.starter ? (
                  <span className={styles["meta"]}>Runs it</span>
                ) : person.role !== "owner" ? (
                  <span className={styles["meta"]}>
                    {person.role === "viewer" ? "Can read it" : "Helps on it"}
                  </span>
                ) : null}
              </span>
              {person.you || starter?.you ? (
                <ConfirmButton
                  label={person.you ? "Leave" : "Remove"}
                  confirm={
                    person.you ? "Leave project" : `Remove ${person.name}`
                  }
                  keep={person.you ? "Stay" : "Keep"}
                  busy={working}
                  onConfirm={() => void takeOff(person)}
                />
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles["quiet"]}>You</p>
      )}
      {several && starter ? (
        <p className={styles["quiet"]}>
          {starter.you
            ? "Only you can remove people or delete it. If you leave, whoever has been on it longest takes that over."
            : `Only ${starter.name} can remove people or delete it. You can leave.`}
        </p>
      ) : null}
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
