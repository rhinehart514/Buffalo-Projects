"use client";

import { useEffect, useState } from "react";

import { projectShareLink, setProjectShareLink } from "./ownerActions";
import { ownerToken } from "./ownerClient";
import styles from "./Record.module.css";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";

function failed(text: string) {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}

/**
 * While pages aren't public, a project leaves only by a link its owner sends.
 * Turning it off takes the project back at once.
 */
export function ShareLink({
  projectId,
  name,
}: {
  projectId: string;
  name: string;
}) {
  const [link, setLink] = useState<string | null | undefined>(undefined);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    let live = true;
    void ownerToken()
      .then((token) => projectShareLink(token, projectId))
      .then((result) => {
        if (live) {
          setLink(result.ok ? result.value.link : null);
        }
      })
      .catch(() => {
        if (live) {
          setLink(null);
        }
      });
    return () => {
      live = false;
    };
  }, [projectId]);

  async function change(on: boolean) {
    setWorking(true);
    const result = await setProjectShareLink(
      await ownerToken(),
      projectId,
      on,
    ).catch(() => ({ ok: false as const, error: "Couldn’t change the link." }));
    setWorking(false);
    if (!result.ok) {
      failed(result.error);
      return;
    }
    setLink(result.value.link);
    say({
      look: "toast",
      tone: "done",
      text: on
        ? "Link on. Anyone you send it to can read it."
        : `${name} is back to only you`,
      irreversible: true,
    });
  }

  const url = link ? `${window.location.origin}/s/${link}` : null;
  return (
    <div className={styles["badge"]}>
      <p className={styles["quiet"]}>
        Pages aren’t public right now. Share a project by its link.
      </p>
      {url ? (
        <>
          <code className={styles["code"]}>{url}</code>
          <span className={styles["ownerCell"]}>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                void navigator.clipboard.writeText(url).then(
                  () =>
                    say({
                      look: "toast",
                      text: "Link copied",
                      irreversible: true,
                    }),
                  () => failed("Select it and copy instead"),
                )
              }
            >
              Copy link
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={working}
              onClick={() => void change(false)}
            >
              Turn off
            </Button>
          </span>
        </>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          disabled={working || link === undefined}
          onClick={() => void change(true)}
        >
          Make a link
        </Button>
      )}
    </div>
  );
}

export function BadgeCopy({
  markdown,
  path,
}: {
  markdown: string;
  path: string;
}) {
  return (
    <div className={styles["badge"]}>
      <img
        src={`${path}/badge.svg`}
        alt="Stage badge"
        className={styles["badgeImage"]}
      />
      <code className={styles["code"]}>{markdown}</code>
      <Button
        variant="secondary"
        size="sm"
        onClick={() =>
          void navigator.clipboard.writeText(markdown).then(
            () =>
              say({ look: "toast", text: "Badge copied", irreversible: true }),
            () => failed("Select it and copy instead"),
          )
        }
      >
        Copy for your README
      </Button>
    </div>
  );
}
