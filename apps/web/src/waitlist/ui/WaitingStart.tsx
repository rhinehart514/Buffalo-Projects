"use client";

import { useRef, useState, type FormEvent } from "react";

import css from "./WaitingStart.module.css";

import { ClientRequestError } from "@/lib/http/clientRequest";
import add from "@/profile/AddProject.module.css";
import { Icon, Move, useSay } from "@/profile/parts";
import { NamingFields } from "@/profile/ProjectNaming";
import { Sheet, sheet } from "@/profile/Sheet";
import type { ProfileActions } from "@/profile/useProfile";

/**
 * The first move for someone with nothing on their board yet: a plate that
 * says "Haven't built anything yet? Start here." and opens New project by
 * name, on the shared sheet. A waiting person's project pages are not open
 * yet, so the project lands on the board and the sheet closes there.
 */
export function WaitingStart({
  actions,
}: {
  actions: Pick<ProfileActions, "addNamed">;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section className={css["plate"]} aria-labelledby="waiting-start-head">
      <h2 id="waiting-start-head" className={css["head"]}>
        Haven’t built anything yet? Start here.
      </h2>
      <p className={css["words"]}>
        Give it a name and say in one sentence what it will be. A shop, a film,
        an app, a business or a menu all count. Only you can see it.
      </p>
      <div>
        <Move tone="quiet" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <Icon name="plus" size={14} />
          Start your first project
        </Move>
      </div>
      {open ? (
        <StartSheet actions={actions} onClose={() => setOpen(false)} />
      ) : null}
    </section>
  );
}

function StartSheet({
  actions,
  onClose,
}: {
  actions: Pick<ProfileActions, "addNamed">;
  onClose: () => void;
}) {
  const say = useSay();
  const nameField = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState<string | undefined>();
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setProblem("Say what you call it.");
      nameField.current?.focus();
      return;
    }
    setProblem(null);
    setBusy("Adding");
    try {
      const added = await actions.addNamed({
        name: name.trim(),
        line: line.trim() || undefined,
      });
      say({
        text: added.existing
          ? `${added.name} is already on your board.`
          : `${added.name} is on your board. Only you can see it.`,
      });
      onClose();
    } catch (failure) {
      setProblem(
        failure instanceof ClientRequestError
          ? failure.message
          : "Couldn’t add it. Try again.",
      );
      setBusy(undefined);
    }
  }

  return (
    <Sheet
      title="New project"
      locked={Boolean(busy)}
      initialFocus={nameField}
      onClose={onClose}
    >
      <form
        className={sheet["composer"]}
        noValidate
        aria-label="Start your first project"
        onSubmit={(event) => void submit(event)}
      >
        <div className={sheet["body"]}>
          <p className={add["lead"]}>
            It doesn’t need to exist yet. Say what you call it and what it will
            be, and it goes on your board.
          </p>
          <NamingFields
            name={name}
            line={line}
            nameField={nameField}
            problem={problem}
            onName={(next) => {
              setName(next);
              setProblem(null);
            }}
            onLine={setLine}
          />
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>Only you can see it.</p>
          <Move tone="quiet" disabled={Boolean(busy)} onClick={onClose}>
            Cancel
          </Move>
          <Move type="submit" working={busy}>
            Add it
          </Move>
        </div>
      </form>
    </Sheet>
  );
}
