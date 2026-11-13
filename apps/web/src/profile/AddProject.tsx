"use client";

import { m } from "motion/react";
import { Link } from "next-view-transitions";
import { useEffect, useRef, useState, type ReactNode } from "react";

import styles from "./Instrument.module.css";
import { FLOAT, Icon, Key, Move, useSay } from "./parts";
import { projectPath } from "./paths";
import { NamingForm } from "./ProjectNaming";
import type { ProfileActions } from "./useProfile";

import { ClientRequestError } from "@/lib/http/clientRequest";

/** The panel under New project. Closing it gives focus back to New project. */
function FloatingPanel({ children }: { children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  // Closing gives focus back to what opened it. Opened by the n key (or a
  // click that focuses nothing, or a field that took focus as the panel
  // arrived), nothing outside had focus, so New project itself is where it goes.
  useEffect(() => {
    const from = document.activeElement;
    const trigger =
      from instanceof HTMLElement &&
      from !== document.body &&
      !panel.current?.contains(from)
        ? from
        : document.querySelector<HTMLElement>("[data-new-project]");
    return () => {
      const now = document.activeElement;
      if ((!now || now === document.body) && trigger?.isConnected) {
        trigger.focus();
      }
    };
  }, []);
  return (
    <m.div
      ref={panel}
      className={styles["panel"]}
      role="dialog"
      aria-label="Add a project"
      {...FLOAT}
    >
      {children}
    </m.div>
  );
}

/**
 * Add something you made. Anything with a page counts: a shop, a menu, a
 * program, an app. Its own title and picture are read from that page, and it
 * becomes a row like any other. A page that hides behind a sign-in or robot
 * wall is kept under its address, and the person names it.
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
  // The address was already one of the person's projects: open it instead.
  const [already, setAlready] = useState<{ id: string; name: string } | null>(
    null,
  );
  // Added, but its page wouldn't show itself: ask what it's called.
  const [walled, setWalled] = useState<{ id: string; name: string } | null>(
    null,
  );

  useEffect(() => {
    if (floating) {
      field.current?.focus();
    }
  }, [floating]);

  async function add() {
    setBusy(true);
    setProblem(null);
    setAlready(null);
    try {
      const added = await actions.addLink(url.trim());
      if (added.existing) {
        setAlready(added);
        return;
      }
      if (added.walled) {
        setWalled(added);
        setUrl("");
        return;
      }
      say({ text: `${added.name} added. Only you can see it.` });
      setUrl("");
      onClose?.();
    } catch (failure) {
      setProblem(
        failure instanceof ClientRequestError
          ? failure.message
          : "Couldn’t add that address. Try again.",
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
          onChange={(event) => {
            setUrl(event.target.value);
            setAlready(null);
          }}
        />
      </label>
      {already ? (
        <p className={styles["note"]} role="status">
          Already in your projects.{" "}
          <Link href={projectPath(already)} onClick={onClose}>
            Open {already.name}
          </Link>
        </p>
      ) : problem ? (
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
            className={`${styles["quiet"]} ${styles["trail"]}`}
            aria-label="Close"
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
  if (walled) {
    const naming = (
      <NamingForm
        projectId={walled.id}
        name=""
        line={null}
        actions={actions}
        lead="Added. That site won’t show itself to us, so tell us what it is."
        onDone={() => {
          setWalled(null);
          onClose?.();
        }}
      />
    );
    return floating ? (
      <FloatingPanel>{naming}</FloatingPanel>
    ) : (
      <div className={styles["block"]}>{naming}</div>
    );
  }
  return floating ? (
    <FloatingPanel>
      <form className={styles["formContents"]} onSubmit={submit}>
        {form}
      </form>
    </FloatingPanel>
  ) : (
    <form className={styles["block"]} onSubmit={submit}>
      {form}
    </form>
  );
}
