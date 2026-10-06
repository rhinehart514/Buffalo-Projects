"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";

import { newRecordId } from "./api";
import styles from "./ProjectGoals.module.css";

import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import {
  MAX_GAPS,
  type ModelChangeInput,
  type ProjectGoal,
  type ProjectPart,
} from "@/projectModel/contracts";

/** Sends changes at the current revision; resolves to an error message or null. */
export type ApplyChanges = (
  changes: ModelChangeInput[],
) => Promise<string | null>;

function readNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const value = Number(trimmed.replaceAll(",", ""));
  return Number.isFinite(value) ? value : null;
}

interface FormFrameProps {
  readonly title: string;
  readonly error: string | null;
  readonly saving: boolean;
  readonly submitLabel: string;
  readonly canSubmit: boolean;
  readonly onSubmit: () => void;
  readonly onCancel: () => void;
  readonly children: ReactNode;
}

function FormFrame({
  title,
  error,
  saving,
  submitLabel,
  canSubmit,
  onSubmit,
  onCancel,
  children,
}: FormFrameProps) {
  const headingId = useId();
  const handle = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (canSubmit && !saving) {
      onSubmit();
    }
  };
  return (
    <form
      className={styles["form"]}
      aria-labelledby={headingId}
      onSubmit={handle}
    >
      <h3 id={headingId}>{title}</h3>
      {children}
      {error ? (
        <p className={styles["formError"]} role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles["formActions"]}>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={!canSubmit || saving}
          status={saving ? "pending" : undefined}
        >
          {saving ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function useSubmit(apply: ApplyChanges, onDone: () => void) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (changes: ModelChangeInput[]) => {
    setSaving(true);
    setError(null);
    const message = await apply(changes);
    setSaving(false);
    if (message) {
      setError(message);
      return;
    }
    onDone();
  };
  return { saving, error, setError, submit };
}

// ── Goal ────────────────────────────────────────────────────────────────

interface GoalEditorProps {
  readonly goal: ProjectGoal | null;
  readonly apply: ApplyChanges;
  readonly onClose: () => void;
}

export function GoalEditor({ goal, apply, onClose }: GoalEditorProps) {
  const id = useId();
  const [title, setTitle] = useState(goal?.title ?? "");
  const [unit, setUnit] = useState(goal?.unit ?? "");
  const [current, setCurrent] = useState(
    goal?.current === null || goal?.current === undefined
      ? ""
      : String(goal.current),
  );
  const [target, setTarget] = useState(goal ? String(goal.target) : "");
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? "");
  const { saving, error, setError, submit } = useSubmit(apply, onClose);

  const targetValue = readNumber(target);
  const currentValue = readNumber(current);
  const currentChanged =
    currentValue !== null && currentValue !== (goal?.current ?? null);
  const canSubmit =
    title.trim().length > 0 && unit.trim().length > 0 && targetValue !== null;

  const save = () => {
    if (targetValue === null) {
      setError("The target needs a number.");
      return;
    }
    if (current.trim() && currentValue === null) {
      setError("The current value needs a number.");
      return;
    }
    const base = {
      id: goal?.id ?? newRecordId("goal"),
      title: title.trim(),
      unit: unit.trim(),
      target: targetValue,
      targetDate: targetDate || null,
    };
    void submit([
      {
        kind: "setGoal",
        goal: currentChanged ? { ...base, current: currentValue } : base,
      },
    ]);
  };

  return (
    <FormFrame
      title={goal ? "Edit goal" : "Add a goal"}
      error={error}
      saving={saving}
      submitLabel={goal ? "Save goal" : "Add goal"}
      canSubmit={canSubmit}
      onSubmit={save}
      onCancel={onClose}
    >
      <div className={styles["field"]}>
        <label htmlFor={`${id}-title`}>Goal</label>
        <Input
          id={`${id}-title`}
          value={title}
          maxLength={120}
          placeholder="Paying pilot organizations"
          onChange={(event) => setTitle(event.target.value)}
        />
      </div>
      <div className={styles["fieldGrid"]}>
        <div className={styles["field"]}>
          <label htmlFor={`${id}-current`}>Now</label>
          <Input
            id={`${id}-current`}
            inputMode="decimal"
            value={current}
            placeholder="0"
            onChange={(event) => setCurrent(event.target.value)}
          />
        </div>
        <div className={styles["field"]}>
          <label htmlFor={`${id}-target`}>Target</label>
          <Input
            id={`${id}-target`}
            inputMode="decimal"
            value={target}
            placeholder="10"
            onChange={(event) => setTarget(event.target.value)}
          />
        </div>
        <div className={styles["field"]}>
          <label htmlFor={`${id}-unit`}>Unit</label>
          <Input
            id={`${id}-unit`}
            value={unit}
            maxLength={40}
            placeholder="orgs"
            onChange={(event) => setUnit(event.target.value)}
          />
        </div>
        <div className={styles["field"]}>
          <label htmlFor={`${id}-date`}>By</label>
          <Input
            id={`${id}-date`}
            type="date"
            value={targetDate}
            onChange={(event) => setTargetDate(event.target.value)}
          />
        </div>
      </div>
    </FormFrame>
  );
}

interface ObserveFormProps {
  readonly goal: ProjectGoal;
  readonly apply: ApplyChanges;
  readonly onClose: () => void;
}

/** Records today's number for one goal. */
export function ObserveForm({ goal, apply, onClose }: ObserveFormProps) {
  const id = useId();
  const [raw, setRaw] = useState(
    goal.current === null ? "" : String(goal.current),
  );
  const { saving, error, submit } = useSubmit(apply, onClose);
  const value = readNumber(raw);
  return (
    <FormFrame
      title={`Update “${goal.title}”`}
      error={error}
      saving={saving}
      submitLabel="Save number"
      canSubmit={value !== null}
      onSubmit={() => {
        if (value !== null) {
          void submit([{ kind: "observeGoal", goalId: goal.id, value }]);
        }
      }}
      onCancel={onClose}
    >
      <div className={styles["field"]}>
        <label htmlFor={`${id}-value`}>Current {goal.unit}</label>
        <Input
          id={`${id}-value`}
          inputMode="decimal"
          value={raw}
          onChange={(event) => setRaw(event.target.value)}
        />
      </div>
    </FormFrame>
  );
}

// ── Goal choice ─────────────────────────────────────────────────────────

interface GoalChoiceProps {
  readonly legend: string;
  readonly goals: readonly ProjectGoal[];
  readonly selected: readonly string[];
  readonly onChange: (goalIds: string[]) => void;
}

function GoalChoice({ legend, goals, selected, onChange }: GoalChoiceProps) {
  if (goals.length === 0) {
    return null;
  }
  return (
    <fieldset>
      <legend>{legend}</legend>
      {goals.map((goal, index) => (
        <Checkbox
          key={goal.id}
          label={`G${index + 1} · ${goal.title}`}
          checked={selected.includes(goal.id)}
          onCheckedChange={(checked) =>
            onChange(
              checked
                ? [...selected, goal.id]
                : selected.filter((goalId) => goalId !== goal.id),
            )
          }
        />
      ))}
    </fieldset>
  );
}

// ── Part ────────────────────────────────────────────────────────────────

interface PartEditorProps {
  readonly part: ProjectPart | null;
  readonly goals: readonly ProjectGoal[];
  readonly apply: ApplyChanges;
  readonly onClose: () => void;
}

export function PartEditor({ part, goals, apply, onClose }: PartEditorProps) {
  const id = useId();
  const [name, setName] = useState(part?.name ?? "");
  const [state, setState] = useState(part?.state ?? "");
  const [progress, setProgress] = useState(
    part?.progress === null || part?.progress === undefined
      ? ""
      : String(part.progress),
  );
  const [gaps, setGaps] = useState(part?.gaps.join("\n") ?? "");
  const [goalIds, setGoalIds] = useState<string[]>(
    part ? [...part.goalIds] : [],
  );
  const { saving, error, setError, submit } = useSubmit(apply, onClose);

  const save = () => {
    const progressValue = readNumber(progress);
    if (
      progress.trim() &&
      (progressValue === null || !Number.isInteger(progressValue))
    ) {
      setError("Progress is a whole number from 0 to 100.");
      return;
    }
    if (progressValue !== null && (progressValue < 0 || progressValue > 100)) {
      setError("Progress is a whole number from 0 to 100.");
      return;
    }
    const gapList = gaps
      .split("\n")
      .map((gap) => gap.trim())
      .filter(Boolean);
    if (gapList.length > MAX_GAPS) {
      setError(`List at most ${MAX_GAPS} gaps.`);
      return;
    }
    if (progressValue !== null && progressValue < 100 && gapList.length === 0) {
      setError("Name at least one gap behind a % below 100.");
      return;
    }
    void submit([
      {
        kind: "setPart",
        part: {
          id: part?.id ?? newRecordId("part"),
          name: name.trim(),
          state: state.trim() || null,
          progress: progressValue,
          gaps: gapList,
          goalIds,
        },
      },
    ]);
  };

  return (
    <FormFrame
      title={part ? `Edit “${part.name}”` : "Add a part"}
      error={error}
      saving={saving}
      submitLabel={part ? "Save part" : "Add part"}
      canSubmit={name.trim().length > 0}
      onSubmit={save}
      onCancel={onClose}
    >
      <div className={styles["fieldGrid"]}>
        <div className={styles["field"]}>
          <label htmlFor={`${id}-name`}>Part</label>
          <Input
            id={`${id}-name`}
            value={name}
            maxLength={80}
            placeholder="Onboarding"
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className={styles["field"]}>
          <label htmlFor={`${id}-state`}>State</label>
          <Input
            id={`${id}-state`}
            value={state}
            maxLength={80}
            placeholder="In testing"
            onChange={(event) => setState(event.target.value)}
          />
        </div>
        <div className={styles["field"]}>
          <label htmlFor={`${id}-progress`}>Progress %</label>
          <Input
            id={`${id}-progress`}
            inputMode="numeric"
            value={progress}
            placeholder="Leave blank if unknown"
            onChange={(event) => setProgress(event.target.value)}
          />
        </div>
      </div>
      <div className={styles["field"]}>
        <label htmlFor={`${id}-gaps`}>Gaps, one per line</label>
        <Textarea
          id={`${id}-gaps`}
          rows={3}
          value={gaps}
          placeholder="No password reset yet"
          onChange={(event) => setGaps(event.target.value)}
        />
      </div>
      <GoalChoice
        legend="Serves"
        goals={goals}
        selected={goalIds}
        onChange={setGoalIds}
      />
    </FormFrame>
  );
}

// ── Move ────────────────────────────────────────────────────────────────

interface MoveComposerProps {
  readonly goals: readonly ProjectGoal[];
  readonly apply: ApplyChanges;
  readonly onClose: () => void;
}

export function MoveComposer({ goals, apply, onClose }: MoveComposerProps) {
  const id = useId();
  const [text, setText] = useState("");
  const [why, setWhy] = useState("");
  const [goalIds, setGoalIds] = useState<string[]>(
    goals[0] ? [goals[0].id] : [],
  );
  const { saving, error, submit } = useSubmit(apply, onClose);
  return (
    <FormFrame
      title="Propose a next move"
      error={error}
      saving={saving}
      submitLabel="Propose move"
      canSubmit={text.trim().length > 0 && goalIds.length > 0}
      onSubmit={() =>
        void submit([
          {
            kind: "proposeMove",
            move: {
              id: newRecordId("move"),
              text: text.trim(),
              why: why.trim() || null,
              goalIds,
              proposedVia: "web",
            },
          },
        ])
      }
      onCancel={onClose}
    >
      <div className={styles["field"]}>
        <label htmlFor={`${id}-text`}>Move</label>
        <Input
          id={`${id}-text`}
          value={text}
          maxLength={200}
          placeholder="Call the two pilot organizations"
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      <div className={styles["field"]}>
        <label htmlFor={`${id}-why`}>Why it moves a goal</label>
        <Textarea
          id={`${id}-why`}
          rows={2}
          maxLength={400}
          value={why}
          onChange={(event) => setWhy(event.target.value)}
        />
      </div>
      <GoalChoice
        legend="Serves (pick at least one)"
        goals={goals}
        selected={goalIds}
        onChange={setGoalIds}
      />
    </FormFrame>
  );
}
