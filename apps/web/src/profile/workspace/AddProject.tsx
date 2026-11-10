"use client";

import { m } from "motion/react";
import { Link } from "next-view-transitions";
import { useEffect, useRef, useState } from "react";

import styles from "./Instrument.module.css";
import { FLOAT, Icon, Key, Move, useSay } from "./parts";
import type { ProfileActions } from "./useProfile";

import { ClientRequestError } from "@/lib/http/clientRequest";

/**
 * Add something you made. Anything with a page counts: a shop, a menu, a
 * program, an app. Its own title and picture are read from that page, and it
 * becomes a row like any other. Code can come from GitHub instead.
 */
export function AddProject({
  actions,
  floating,
  onClose,
}: {
  actions: ProfileActions;
  /** Drawn as a panel under what opened it, not in the flow of the page. */
  floating?: boolean;
  onClose?: () => void;
}) {
  const say = useSay();
  const field = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (floating) {
      field.current?.focus();
    }
  }, [floating]);

  async function add() {
    setBusy(true);
    setProblem(null);
    try {
      const added = await actions.addLink(url.trim());
      say({ text: `${added.name} is on your table. It starts private.` });
      setUrl("");
      onClose?.();
    } catch (failure) {
      setProblem(
        failure instanceof ClientRequestError
          ? failure.message
          : "That didn’t go through. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const form = (
    <>
      <label className={styles["well"]}>
        <span className={styles["mono"]}>
          the address of something you made
        </span>
        <input
          ref={field}
          required
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={500}
          placeholder="yourshop.com"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
      </label>
      {problem ? (
        <p className={styles["note"]} role="alert" data-tone="bad">
          {problem}
        </p>
      ) : (
        <p className={styles["note"]}>
          Its name and picture are read from the page. Nobody else sees it until
          you share it.
        </p>
      )}
      <div className={styles["actions"]}>
        <Move
          type="submit"
          hint="↵"
          working={busy ? "Reading the page" : undefined}
          disabled={!url.trim()}
        >
          Add it
        </Move>
        <Link href="/app/import" className={styles["quiet"]}>
          <Icon name="plus" />
          From GitHub
        </Link>
        {onClose ? (
          <button
            type="button"
            className={styles["quiet"]}
            style={{ marginLeft: "auto" }}
            onClick={onClose}
          >
            <Key>esc</Key>
          </button>
        ) : null}
      </div>
    </>
  );
  const submit = (event: { preventDefault: () => void }) => {
    event.preventDefault();
    void add();
  };
  return floating ? (
    <m.form
      className={styles["panel"]}
      role="dialog"
      aria-label="Add a project"
      onSubmit={submit}
      {...FLOAT}
    >
      {form}
    </m.form>
  ) : (
    <form className={styles["block"]} onSubmit={submit}>
      {form}
    </form>
  );
}
