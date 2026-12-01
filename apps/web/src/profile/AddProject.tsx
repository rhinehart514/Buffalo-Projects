"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { AddFromGitHub } from "./AddFromGitHub";
import add from "./AddProject.module.css";
import { Line } from "./OfferingComposer";
import { projectPath } from "./paths";
import { NamingFields, NamingForm } from "./ProjectNaming";
import type { ProjectRow } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { OwnPicture } from "@/components/ui/OwnPicture";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Thumb } from "@/components/ui/Thumb";
import { ClientRequestError } from "@/lib/http/clientRequest";

export type Way = "address" | "name" | "github";

/** One project the person just added, as the sheet shows it back. */
interface Added {
  readonly id: string;
  readonly name: string;
}

/**
 * New project, on one sheet. Anything counts: a shop, a menu, a program, an
 * app, an idea. With an address, its name and picture are read from the page
 * and shown back before the sheet closes; a page that won't show itself is
 * kept under its address and named right here. Without an address, it is
 * added by what the person calls it.
 */
export function AddProject({
  actions,
  rows = [],
  start = "address",
  fromGitHub = false,
  onAdded,
  onClose,
}: {
  /** A repository was added from GitHub: the board reads again. */
  onAdded?: () => void;
  actions: ProfileActions;
  /** Opened from /app/import or GitHub's return: start on the GitHub choice. */
  fromGitHub?: boolean;
  /** The way in it opens on: an idea has no address yet. */
  start?: Way;
  /** The person's projects, so what was just added can be shown back. */
  rows?: readonly ProjectRow[];
  onClose?: () => void;
}) {
  const close = () => onClose?.();
  const router = useRouter();
  const addressField = useRef<HTMLInputElement>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const [way, setWay] = useState<Way>(fromGitHub ? "github" : start);
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState<string | undefined>();
  const [problem, setProblem] = useState<string | null>(null);
  // The address couldn't be read: it can still be added by its name.
  const [unread, setUnread] = useState(false);
  // It was already one of the person's projects: open it instead.
  const [already, setAlready] = useState<Added | null>(null);
  // Added and read: shown back before the sheet closes.
  const [found, setFound] = useState<Added | null>(null);
  // Added, but its page wouldn't show itself: ask what it's called.
  const [walled, setWalled] = useState<Added | null>(null);
  // Changing the name the page gave it.
  const [renaming, setRenaming] = useState(false);

  // Closing gives focus back to New project when nothing else had it (the n
  // key, or /app?new=1, opened the sheet).
  useEffect(
    () => () => {
      const now = document.activeElement;
      if (!now || now === document.body) {
        document.querySelector<HTMLElement>("[data-new-project]")?.focus();
      }
    },
    [],
  );

  // A sheet that moves on to its next step puts the cursor where that step
  // starts: Done once it is shown back, the name when it has to be asked.
  const stage = walled
    ? "walled"
    : found
      ? renaming
        ? "renaming"
        : "found"
      : "form";
  useEffect(() => {
    if (stage === "form") {
      return;
    }
    window.requestAnimationFrame(() => {
      if (stage === "found") {
        document.querySelector<HTMLElement>("[data-add-done]")?.focus();
      } else {
        nameField.current?.focus();
      }
    });
  }, [stage]);

  function switchTo(next: Way) {
    setWay(next);
    setProblem(null);
    setAlready(null);
    // The field that the new way starts with takes the cursor.
    window.requestAnimationFrame(() =>
      next === "github"
        ? undefined
        : (next === "address" ? addressField : nameField).current?.focus(),
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (way === "github") {
      return;
    }
    setProblem(null);
    setAlready(null);
    if (way === "address") {
      if (!url.trim()) {
        setProblem("Paste the address where people find it.");
        addressField.current?.focus();
        return;
      }
      setBusy("Reading the page");
      try {
        const added = await actions.addLink(url.trim());
        if (added.existing) {
          setAlready(added);
        } else if (added.walled) {
          setWalled(added);
        } else {
          setFound(added);
        }
      } catch (failure) {
        setUnread(true);
        setProblem(
          failure instanceof ClientRequestError
            ? failure.message
            : "Couldn’t read that address. Try again.",
        );
      } finally {
        setBusy(undefined);
      }
      return;
    }
    if (!name.trim()) {
      setProblem("Say what you call it.");
      nameField.current?.focus();
      return;
    }
    setBusy("Adding");
    try {
      const added = await actions.addNamed({
        name: name.trim(),
        line: line.trim() || undefined,
        // Carried over when the address couldn't be read.
        address: url.trim() || undefined,
      });
      if (added.existing) {
        setAlready(added);
        return;
      }
      say({
        text: `${added.name} added. Only you can see it.`,
        irreversible: true,
      });
      close();
      // A name alone has nothing to show in a list: its page is where it gets
      // a picture, an address and someone to send it to.
      router.push(projectPath(added));
    } catch (failure) {
      setProblem(
        failure instanceof ClientRequestError
          ? failure.message
          : "Couldn’t add it. Try again.",
      );
    } finally {
      setBusy(undefined);
    }
  }

  if (walled) {
    return (
      <Sheet
        title="What do you call it?"
        initialFocus={nameField}
        onClose={close}
      >
        <NamingForm
          projectId={walled.id}
          name=""
          line={null}
          actions={actions}
          nameField={nameField}
          lead="Added. That page doesn’t let us read it, so say what it is in your own words."
          cancel="Not now"
          promise="Only you can see it."
          onDone={close}
        />
      </Sheet>
    );
  }

  if (found) {
    const row = rows.find((item) => item.id === found.id);
    const shownName = row?.name ?? found.name;
    if (renaming) {
      return (
        <Sheet title="Rename" initialFocus={nameField} onClose={close}>
          <NamingForm
            projectId={found.id}
            name={shownName}
            line={row?.line ?? null}
            actions={actions}
            nameField={nameField}
            onDone={close}
          />
        </Sheet>
      );
    }
    return (
      <Sheet title="Added" onClose={close}>
        <div className={sheet["composer"]}>
          <div className={sheet["body"]}>
            <div className={add["found"]}>
              {row?.picture ? (
                <span className={add["picture"]}>
                  <OwnPicture
                    path={row.picture}
                    alt={`${shownName}, as its page shows it`}
                  />
                </span>
              ) : null}
              <div className={add["foundName"]}>
                {row?.picture ? null : (
                  <Thumb name={shownName} mark={row?.icon} size="tile" />
                )}
                <span>
                  <b>{shownName}</b>
                  {row?.domain ? <span>{row.domain}</span> : null}
                </span>
              </div>
              {row?.line ? <p className={add["line"]}>{row.line}</p> : null}
              <p className={add["note"]}>
                {row && !row.picture
                  ? "Its page shows no picture. You can add one any time."
                  : "Read from its page. Only you can see it."}
              </p>
            </div>
          </div>
          <div className={sheet["foot"]}>
            <p className={sheet["promise"]}>
              <Link
                href={projectPath(found)}
                className={add["github"]}
                onClick={close}
              >
                Open it
              </Link>
            </p>
            <Button variant="move-quiet" onClick={() => setRenaming(true)}>
              Change the name
            </Button>
            <Button variant="move" data-add-done="" onClick={close}>
              Done
            </Button>
          </div>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      title="New project"
      locked={Boolean(busy)}
      initialFocus={start === "address" ? addressField : nameField}
      onClose={close}
    >
      <form
        className={sheet["composer"]}
        noValidate
        aria-label="Add a project"
        onSubmit={(event) => void submit(event)}
      >
        <div className={sheet["body"]}>
          <p className={add["lead"]}>
            A shop, a menu, a program, an app, or an idea. Only you see it until
            you send it or share it.
          </p>
          <SegmentedControl
            label="How to add it"
            value={way}
            onValueChange={switchTo}
            options={[
              { value: "address", label: "Web address" },
              { value: "name", label: "Just a name" },
              { value: "github", label: "From GitHub" },
            ]}
          />

          {way === "github" ? (
            <AddFromGitHub onAdded={() => onAdded?.()} />
          ) : way === "address" ? (
            <Line
              label="Where people find it"
              problem={problem}
              aside={
                unread && problem ? (
                  <button
                    type="button"
                    className={sheet["textMove"]}
                    onClick={() => switchTo("name")}
                  >
                    Add it by its name instead
                  </button>
                ) : null
              }
            >
              <Input
                variant="surface"
                ref={addressField}
                className={sheet["text"]}
                aria-label="Where people find it"
                aria-invalid={Boolean(problem)}
                inputMode="url"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={500}
                placeholder="yourshop.com or an Etsy page"
                value={url}
                onChange={(event) => {
                  setUrl(event.target.value);
                  setProblem(null);
                  setUnread(false);
                  setAlready(null);
                }}
              />
            </Line>
          ) : (
            <NamingFields
              name={name}
              line={line}
              nameField={nameField}
              problem={problem}
              onName={(next) => {
                setName(next);
                setProblem(null);
                setAlready(null);
              }}
              onLine={setLine}
            />
          )}

          {already ? (
            <p className={add["note"]} role="status">
              Already in your projects.{" "}
              <Link href={projectPath(already)} onClick={close}>
                Open {already.name}
              </Link>
            </p>
          ) : way === "address" ? (
            <p className={add["note"]}>
              We read its name and picture from the page.
            </p>
          ) : url.trim() ? (
            <p className={add["note"]}>Kept with its address, {url.trim()}.</p>
          ) : null}
        </div>
        <div className={sheet["foot"]}>
          {way === "github" ? (
            <Button variant="move" onClick={close}>
              Done
            </Button>
          ) : (
            <>
              <Button
                variant="move-quiet"
                disabled={Boolean(busy)}
                onClick={close}
              >
                Cancel
              </Button>
              <Button variant="move" type="submit" working={busy}>
                Add it
              </Button>
            </>
          )}
        </div>
      </form>
    </Sheet>
  );
}
