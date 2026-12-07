"use client";

import { useMemo, useState } from "react";

import { Line } from "./OfferingComposer";
import local from "./ProjectAsks.module.css";

import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Textarea } from "@/components/ui/Textarea";
import { Toggle } from "@/components/ui/toggle";
import { ClientRequestError } from "@/lib/http/clientRequest";
import { cn } from "@/lib/utils";
import type { ProjectAsk } from "@/projectAsks/contracts";
import { runAsk } from "@/projectAsks/ui/askClient";
import {
  draftOf,
  expiryChoices,
  missingFrom,
  type AskDraft,
} from "@/projectAsks/ui/askWords";

const KIND_OPTIONS = [
  { value: "need", label: "I need" },
  { value: "offer", label: "I offer" },
] as const;

const TITLE_MAX = 160;

/**
 * A new ask starts as a need that stays open for 30 days. Words the owner
 * already wrote go in unchanged: as its line when they fit one, else as the
 * longer words under it.
 */
function blank(now: Date, words = ""): AskDraft {
  const [, , thirty] = expiryChoices(now);
  const fits = words.length <= TITLE_MAX;
  return {
    kind: "need",
    title: fits ? words : "",
    text: fits ? "" : words,
    reach: "",
    expiresOn: thirty?.day ?? "",
  };
}

function Fields({
  draft,
  problem,
  onChange,
  now,
  focus,
}: {
  draft: AskDraft;
  problem: string | null;
  onChange: (next: AskDraft) => void;
  now: Date;
  /** The field still empty after the owner's words went in, ready to type. */
  focus?: "title" | "text" | undefined;
}) {
  const need = draft.kind === "need";
  // What is missing is said under the field it is missing from.
  const titleProblem = problem && !draft.title.trim() ? problem : null;
  const textProblem = problem && draft.title.trim() ? problem : null;
  return (
    <>
      <SegmentedControl
        label="What this is"
        options={KIND_OPTIONS}
        value={draft.kind}
        onValueChange={(kind) => onChange({ ...draft, kind })}
      />
      <Line
        label={need ? "What you need" : "What you offer"}
        problem={titleProblem}
      >
        <Input
          variant="surface"
          className={sheet["text"]}
          aria-label={
            need ? "What you need, in a line" : "What you offer, in a line"
          }
          aria-invalid={Boolean(titleProblem)}
          autoFocus={focus === "title"}
          maxLength={TITLE_MAX}
          autoComplete="off"
          placeholder={
            need ? "A second pair of hands on the wall" : "Studio hours, free"
          }
          value={draft.title}
          onChange={(event) =>
            onChange({ ...draft, title: event.target.value })
          }
        />
      </Line>
      <Line label="In your words" problem={textProblem}>
        <Textarea
          className={cn(sheet["text"], local["tall"])}
          aria-label="In your words"
          aria-invalid={Boolean(textProblem)}
          autoFocus={focus === "text"}
          rows={3}
          maxLength={2000}
          placeholder="What it is, and what a yes would mean"
          value={draft.text}
          onChange={(event) => onChange({ ...draft, text: event.target.value })}
        />
      </Line>
      <Line
        label="Who it’s for"
        aside={<span className={sheet["readBack"]}>optional</span>}
      >
        <Input
          variant="surface"
          className={sheet["text"]}
          aria-label="Who it’s for"
          maxLength={200}
          autoComplete="off"
          placeholder="Painters who live near the park"
          value={draft.reach}
          onChange={(event) =>
            onChange({ ...draft, reach: event.target.value })
          }
        />
      </Line>
      <Line label="Open for">
        <div className={local["chips"]} role="group" aria-label="Open for">
          {expiryChoices(now).map((choice) => (
            <Toggle
              key={choice.day}
              className={sheet["chip"]}
              pressed={draft.expiresOn === choice.day}
              onPressedChange={() =>
                onChange({ ...draft, expiresOn: choice.day })
              }
            >
              {choice.label}
            </Toggle>
          ))}
        </div>
      </Line>
    </>
  );
}

/** The words of an ask, saved as a private draft. Publishing is a step of its own. */
function useSave({
  projectId,
  ask,
  initialText,
  onSaved,
}: {
  projectId: string;
  ask: ProjectAsk | null;
  initialText?: string | undefined;
  onSaved: (saved: ProjectAsk) => void;
}) {
  const [now] = useState(() => new Date());
  const [id] = useState(() => ask?.id ?? globalThis.crypto.randomUUID());
  const [draft, setDraft] = useState<AskDraft>(() =>
    ask ? draftOf(ask) : blank(now, initialText),
  );
  const [gap, setGap] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const changed = useMemo(
    () => !ask || JSON.stringify(draftOf(ask)) !== JSON.stringify(draft),
    [ask, draft],
  );

  async function save() {
    const missing = missingFrom(draft);
    setGap(missing);
    if (missing) {
      return;
    }
    setWorking(true);
    setFailed(null);
    try {
      onSaved(
        await runAsk(
          {
            action: "save",
            id,
            expectedRevision: ask?.revision ?? 0,
            projectId,
            kind: draft.kind,
            title: draft.title.trim(),
            text: draft.text.trim(),
            reach: draft.reach.trim() || null,
            expiresOn: draft.expiresOn,
          },
          "That didn’t save. Your words are still here.",
        ),
      );
    } catch (failure) {
      setFailed(
        failure instanceof ClientRequestError
          ? failure.message
          : "That didn’t save. Your words are still here.",
      );
    } finally {
      setWorking(false);
    }
  }
  return {
    now,
    draft,
    setDraft: (next: AskDraft) => {
      setDraft(next);
      setGap(null);
    },
    gap,
    failed,
    working,
    changed,
    save,
  };
}

/** Making an ask opens a sheet; the draft it saves shows only to its owner. */
export function NewAskSheet({
  projectId,
  initialText,
  onSaved,
  onClose,
}: {
  projectId: string;
  /** The owner's own words, written elsewhere first; kept exactly. */
  initialText?: string | undefined;
  onSaved: (saved: ProjectAsk) => void;
  onClose: () => void;
}) {
  const form = useSave({
    projectId,
    ask: null,
    initialText,
    onSaved: (saved) => {
      onSaved(saved);
      onClose();
    },
  });
  return (
    <Sheet title="New ask" locked={form.working} onClose={onClose}>
      <form
        className={sheet["composer"]}
        noValidate
        aria-label="New ask"
        onSubmit={(event) => {
          event.preventDefault();
          void form.save();
        }}
      >
        <div className={sheet["body"]}>
          <Fields
            draft={form.draft}
            problem={form.gap}
            onChange={form.setDraft}
            now={form.now}
            focus={
              initialText
                ? initialText.length <= TITLE_MAX
                  ? "text"
                  : "title"
                : undefined
            }
          />
          {form.failed ? (
            <p role="alert" className={sheet["failed"]}>
              {form.failed}
            </p>
          ) : null}
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>
            Saved as a draft. Nothing shows until you publish it.
          </p>
          <Button
            variant="move-quiet"
            disabled={form.working}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            variant="move"
            type="submit"
            working={form.working ? "Saving" : undefined}
          >
            Save draft
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/** Changing an ask in place, under its row. Saved words are a draft again until approved. */
export function EditAsk({
  projectId,
  ask,
  onSaved,
  onClose,
}: {
  projectId: string;
  ask: ProjectAsk;
  onSaved: (saved: ProjectAsk) => void;
  onClose: () => void;
}) {
  const form = useSave({
    projectId,
    ask,
    onSaved: (saved) => {
      onSaved(saved);
      onClose();
    },
  });
  return (
    <form
      className={local["form"]}
      noValidate
      aria-label={`Edit ${ask.title}`}
      onSubmit={(event) => {
        event.preventDefault();
        void form.save();
      }}
    >
      <Fields
        draft={form.draft}
        problem={form.gap}
        onChange={form.setDraft}
        now={form.now}
      />
      {ask.publication === "published" ? (
        <p className={local["panelWords"]}>
          Saving takes it off the page until you approve the new words.
        </p>
      ) : null}
      {form.failed ? (
        <p role="alert" className={local["problem"]}>
          {form.failed}
        </p>
      ) : null}
      <div className={local["panelFoot"]}>
        <Button variant="move-quiet" disabled={form.working} onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="move"
          type="submit"
          disabled={!form.changed}
          working={form.working ? "Saving" : undefined}
        >
          Save draft
        </Button>
      </div>
    </form>
  );
}
