"use client";

import { useEffect, useState } from "react";

import { projectShareLink, setProjectShareLink } from "./ownerActions";
import { ownerToken } from "./ownerClient";
import styles from "./Record.module.css";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";

function linkUrl(link: string): string {
  return `${window.location.origin}/s/${link}`;
}

function failed(text: string) {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}

/**
 * A project leaves only by a link its owner sends.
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
    // Making the link copies it: the next thing anyone does is paste it.
    const made = result.value.link ? linkUrl(result.value.link) : null;
    const copied = made
      ? await navigator.clipboard.writeText(made).then(
          () => true,
          () => false,
        )
      : false;
    say({
      look: "toast",
      tone: "done",
      text: on
        ? copied
          ? "Link copied. Anyone you send it to can read it."
          : "Link on. Anyone you send it to can read it."
        : `${name} is back to only you`,
      irreversible: true,
    });
  }

  const url = link ? linkUrl(link) : null;
  return (
    <div className={styles["badge"]}>
      <p className={styles["quiet"]}>
        {url
          ? "Anyone with this link can read it. Turn it off and it’s yours alone again."
          : "Only you see it until you send someone its link."}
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
          Make and copy a link
        </Button>
      )}
    </div>
  );
}
