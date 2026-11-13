"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import styles from "./PublishPrompt.module.css";

import { Button } from "@/components/ui/Button";
import type { BuilderPrivacy } from "@/domain/builderPrivacy";
import { clientRequest, ClientRequestError } from "@/lib/http/clientRequest";
import { emitBuilderChanged } from "@/lib/projectEvents";

const DISMISS_KEY_PREFIX = "bp:publish-prompt-dismissed:";

export interface PublishPromptInput {
  /** Saved profile privacy; `undefined` means it could not be read. */
  readonly privacy: BuilderPrivacy | undefined;
  readonly projectCount: number;
  /** Public work entries; `null` when the count could not be read. */
  readonly publicWorkEntryCount: number | null;
  readonly dismissed: boolean;
}

/**
 * Offer publishing only to a private Builder who has something to show: a
 * first Project or a public work entry. Link-shared profiles made a sharing
 * choice already, and an unknown privacy never prompts. Publishing is never
 * automatic; this only offers the explicit choice.
 */
export function shouldShowPublishPrompt(input: PublishPromptInput): boolean {
  if (input.dismissed || input.privacy !== "private") {
    return false;
  }
  return input.projectCount > 0 || (input.publicWorkEntryCount ?? 0) > 0;
}

function dismissKey(handle: string): string {
  return `${DISMISS_KEY_PREFIX}${handle}`;
}

function readDismissed(handle: string): boolean {
  try {
    return window.localStorage.getItem(dismissKey(handle)) === "1";
  } catch {
    return false;
  }
}

export function PublishPrompt({
  handle,
  privacy,
  projectCount,
  publicWorkEntryCount,
}: {
  handle: string;
  privacy: BuilderPrivacy | undefined;
  projectCount: number;
  publicWorkEntryCount: number | null;
}) {
  // Start hidden until storage is read so a dismissed prompt never flashes.
  const [dismissed, setDismissed] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDismissed(readDismissed(handle));
  }, [handle]);

  if (
    !shouldShowPublishPrompt({
      privacy,
      projectCount,
      publicWorkEntryCount,
      dismissed,
    })
  ) {
    return null;
  }

  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(dismissKey(handle), "1");
    } catch {
      // Without storage the prompt simply returns on the next visit.
    }
  };

  const publish = async () => {
    setBusy(true);
    try {
      await clientRequest<unknown>("/api/builder", {
        method: "PUT",
        body: JSON.stringify({ privacy: "public" }),
      });
      toast.success("Your profile is public.");
      emitBuilderChanged();
    } catch (cause) {
      toast.error(
        cause instanceof ClientRequestError
          ? cause.message
          : "Couldn’t publish your profile. Try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles["prompt"]} aria-labelledby="publish-heading">
      <h2 id="publish-heading">Ready to show your work?</h2>
      <p>
        Your profile is private. Only you can see it. If you publish, anyone can
        open buffaloprojects.com/b/{handle}, it can appear in the Builders
        directory, and search engines can find it.
      </p>
      <ul>
        <li>
          Public: your name, handle, photo, introduction, skills, and the links
          you added, plus the projects and updates you mark public and the
          vouches on them. If you connected GitHub, its activity shows too.
        </li>
        <li>
          Still private: private projects, private updates, and your email.
        </li>
        <li>
          You can switch back to private anytime under Edit profile → Who can
          see it.
        </li>
      </ul>
      <div className={styles["actions"]}>
        <Button
          type="button"
          onClick={() => void publish()}
          status={busy ? "pending" : "idle"}
        >
          Publish my profile
        </Button>
        <Button type="button" variant="ghost" onClick={dismiss}>
          Not now
        </Button>
      </div>
    </section>
  );
}
