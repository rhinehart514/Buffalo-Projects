"use client";

import { useState, type FormEvent } from "react";

import type { AttachedAddress } from "./profileApi";
import bold from "./ProjectBold.module.css";

import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { detectSource } from "@/lib/sourceDetection";

/** What the composer's words are: an address to read, or the owner's ask. */
export type ComposerIntent =
  | { readonly kind: "empty" }
  | { readonly kind: "address"; readonly url: string }
  | { readonly kind: "ask"; readonly text: string };

/**
 * One word with no spaces that reads as a site or a GitHub repo is an
 * address; anything else is the owner's ask, in exactly their words. Pure.
 */
export function composerIntent(input: string): ComposerIntent {
  const text = input.trim();
  if (!text) {
    return { kind: "empty" };
  }
  if (!/\s/u.test(text)) {
    const source = detectSource(text).kind;
    if (
      source === "website" ||
      source === "github" ||
      /^https?:\/\//iu.test(text)
    ) {
      return { kind: "address", url: text };
    }
  }
  return { kind: "ask", text };
}

/**
 * One field under a project's name. Paste its address and it is read, and
 * the Stage above moves with what it found. Write what it needs and the ask
 * opens as a draft in those exact words; publishing stays its own approval.
 */
export function ProjectComposer({
  attach,
  onAsk,
}: {
  /** Reads the address onto the project; the profile reloads when it took. */
  attach: (url: string) => Promise<AttachedAddress>;
  /** Opens a draft ask in these words; absent when it can't take an ask. */
  onAsk?: ((text: string) => void) | undefined;
}) {
  const [value, setValue] = useState("");
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState<{
    readonly text: string;
    readonly github: boolean;
  } | null>(null);
  const intent = composerIntent(value);
  const ready = intent.kind === "address" || (intent.kind === "ask" && !!onAsk);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || intent.kind === "empty") {
      return;
    }
    if (intent.kind === "ask") {
      // The ask's own sheet saves it, and the server holds the open limit.
      onAsk?.(intent.text);
      return;
    }
    setPending(true);
    setFailed(null);
    try {
      const result = await attach(intent.url);
      if (result.ok) {
        // The Stage above moves with the reload; the field just empties.
        setValue("");
      } else {
        setFailed({ text: result.error, github: result.github === true });
      }
    } catch {
      setFailed({
        text: "Couldn’t add that address. Try again.",
        github: false,
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={bold["composer"]}>
      <form
        className={bold["composerRow"]}
        noValidate
        onSubmit={(event) => void submit(event)}
      >
        <Input
          className={bold["composerField"]}
          aria-label="Paste its address, or write what it needs"
          placeholder="Paste its address, or write what it needs"
          autoComplete="off"
          maxLength={2000}
          disabled={pending}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setFailed(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && (value || failed)) {
              // Escape clears this field; the page must not also go back.
              event.preventDefault();
              event.stopPropagation();
              setValue("");
              setFailed(null);
            }
          }}
        />
        <Button
          variant="move-quiet"
          size="sm"
          type="submit"
          // Quiet and sunk while there is nothing to add; once there is, it
          // reads as the thing Enter does.
          className={ready ? bold["composerReady"] : undefined}
          disabled={!ready}
          hint={ready && !pending ? "↵" : undefined}
          working={pending ? "Reading" : undefined}
        >
          {intent.kind === "ask" ? "Draft the ask" : "Add"}
        </Button>
      </form>
      {failed ? (
        <p className={bold["composerSaid"]} data-tone="failed" role="alert">
          {failed.text}
          {failed.github ? (
            <>
              {" "}
              <Link href="/app/sources">Connect GitHub</Link>
            </>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
