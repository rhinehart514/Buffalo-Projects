"use client";

import { type FormEvent, useState } from "react";

import styles from "./ScoutSheets.module.css";

import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/Select";
import { whyFailed } from "@/lib/http/whyFailed";
import {
  OPENING_KIND_LABELS,
  OPENING_KINDS,
  type OpeningKind,
} from "@/openings/contracts";
import {
  type ScoutAnswer,
  scoutAnswerInputSchema,
  type ScoutLook,
  type ScoutLookInput,
  scoutLookSchema,
  type ScoutMove,
} from "@/scout/contracts";
import {
  SELLING_MAKE_LABELS,
  SELLING_MAKES,
  type SellingMake,
} from "@/selling/contracts";
import { todayIso } from "@/time/buffaloDate";

/*
 * The two things a person tells a project's scout: what to look for, and who
 * they asked. Both are their own words and days; neither is sent to anyone.
 */

/** Runs one save at a time and holds what went wrong. */
function useSave(done: () => void) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const run = async (work: () => Promise<void>, text: string) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
      say({ text, irreversible: true });
      done();
    } catch (error) {
      setProblem(
        whyFailed(
          error instanceof Error
            ? error.message
            : "That didn’t save. Try again.",
        ),
      );
      setBusy(false);
    }
  };
  return { busy, problem, setProblem, run };
}

function Foot({
  problem,
  promise,
  busy,
}: {
  problem: string | null;
  promise: string;
  busy: boolean;
}) {
  return (
    <div className={sheet["foot"]}>
      {problem ? (
        <p className={styles["problem"]} role="alert">
          {problem}
        </p>
      ) : (
        <p className={sheet["promise"]}>{promise}</p>
      )}
      <Button
        type="submit"
        disabled={busy}
        status={busy ? "pending" : undefined}
      >
        Save
      </Button>
    </div>
  );
}

const phrasesOf = (typed: string) =>
  typed
    .split(/[,\n]/u)
    .map((phrase) => phrase.trim())
    .filter(Boolean);

export function LookSheet({
  look,
  onSave,
  onStop,
  onClose,
}: {
  look: ScoutLook | null;
  onSave: (look: ScoutLookInput) => Promise<void>;
  onStop: () => Promise<void>;
  onClose: () => void;
}) {
  const [making, setMaking] = useState(look?.making ?? "");
  const [kinds, setKinds] = useState<readonly OpeningKind[]>(
    look?.kinds ?? ["money"],
  );
  const [goods, setGoods] = useState<SellingMake | null>(look?.goods ?? null);
  const [eventWords, setEventWords] = useState(
    look?.eventWords.join(", ") ?? "",
  );
  const [buyerWords, setBuyerWords] = useState(
    look?.buyerWords.join(", ") ?? "",
  );
  const { busy, problem, setProblem, run } = useSave(onClose);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const typed = scoutLookSchema.safeParse({
      making,
      kinds,
      goods,
      eventWords: phrasesOf(eventWords),
      buyerWords: phrasesOf(buyerWords),
    });
    if (!typed.success) {
      const [issue] = typed.error.issues;
      setProblem(
        issue?.path.length === 2
          ? "Use up to 8 short phrases, with commas between them."
          : (issue?.message ?? "Something is missing."),
      );
      return;
    }
    void run(() => onSave(typed.data), "Looking");
  };

  return (
    <Sheet title="What to look for" onClose={onClose} locked={busy}>
      <form className={sheet["form"]} onSubmit={submit} noValidate>
        <div className={sheet["body"]}>
          <Field.Root>
            <Field.Label>What are you making?</Field.Label>
            <Input
              value={making}
              maxLength={200}
              placeholder="Painted signs and murals for shops"
              onChange={(event) => setMaking(event.target.value)}
            />
            <Field.Description>
              In your words. It’s a reminder for you and your team.
            </Field.Description>
          </Field.Root>
          <fieldset className={styles["kinds"]}>
            <legend className={styles["label"]}>Look for</legend>
            {OPENING_KINDS.map((kind) => (
              <Checkbox
                key={kind}
                label={OPENING_KIND_LABELS[kind]}
                checked={kinds.includes(kind)}
                onCheckedChange={(on) =>
                  setKinds(
                    OPENING_KINDS.filter((each) =>
                      each === kind ? on : kinds.includes(each),
                    ),
                  )
                }
              />
            ))}
          </fieldset>
          {kinds.includes("place") ? (
            <Field.Root>
              <Field.Label>What would you sell there?</Field.Label>
              <NativeSelect
                value={goods ?? ""}
                onChange={(event) =>
                  setGoods(
                    SELLING_MAKES.find((make) => make === event.target.value) ??
                      null,
                  )
                }
              >
                <option value="">Anything</option>
                {SELLING_MAKES.map((make) => (
                  <option key={make} value={make}>
                    {SELLING_MAKE_LABELS[make]}
                  </option>
                ))}
              </NativeSelect>
            </Field.Root>
          ) : null}
          {kinds.includes("event") ? (
            <Field.Root>
              <Field.Label>What kind of events?</Field.Label>
              <Input
                value={eventWords}
                placeholder="craft fair, gallery opening"
                onChange={(event) => setEventWords(event.target.value)}
              />
              <Field.Description>
                Commas between them. An event fits when its listing has every
                word of one.
              </Field.Description>
            </Field.Root>
          ) : null}
          {kinds.includes("buyer") ? (
            <Field.Root>
              <Field.Label>What would they buy from you?</Field.Label>
              <Input
                value={buyerWords}
                placeholder="mural, sign painting"
                onChange={(event) => setBuyerWords(event.target.value)}
              />
              <Field.Description>
                Matched to what public agencies here reported buying. Those
                purchases are past, so ask before you count on one.
              </Field.Description>
            </Field.Root>
          ) : null}
          {look ? (
            <div className={styles["moves"]}>
              <ConfirmButton
                label="Stop looking"
                confirm="Stop and delete this"
                busy={busy}
                onConfirm={() => void run(onStop, "Stopped looking")}
              />
            </div>
          ) : null}
        </div>
        <Foot
          problem={problem}
          promise="People on this project see this."
          busy={busy}
        />
      </form>
    </Sheet>
  );
}

const SAID_WORDS = { "": "No answer yet", yes: "Yes", no: "No" } as const;

export function AskedSheet({
  about,
  held,
  onSave,
  onClose,
}: {
  about: { readonly key: string; readonly title: string };
  held: ScoutAnswer | undefined;
  onSave: (move: ScoutMove) => Promise<void>;
  onClose: () => void;
}) {
  const today = todayIso();
  const [askedOn, setAskedOn] = useState(held?.askedOn ?? today);
  const [said, setSaid] = useState<ScoutAnswer["said"]>(held?.said ?? null);
  const [answeredOn, setAnsweredOn] = useState(held?.answeredOn ?? today);
  const [share, setShare] = useState(held?.share ?? false);
  const { busy, problem, setProblem, run } = useSave(onClose);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const typed = scoutAnswerInputSchema.safeParse({
      key: about.key,
      askedOn,
      said,
      answeredOn: said ? answeredOn : null,
      share,
    });
    if (!typed.success) {
      const [issue] = typed.error.issues;
      setProblem(
        issue?.code === "custom" ? issue.message : "Pick the day it happened.",
      );
      return;
    }
    void run(() => onSave(typed.data), "Saved");
  };

  return (
    <Sheet title={about.title} onClose={onClose} locked={busy}>
      <form className={sheet["form"]} onSubmit={submit} noValidate>
        <div className={sheet["body"]}>
          <Field.Root>
            <Field.Label>Day you asked</Field.Label>
            <Input
              type="date"
              max={today}
              value={askedOn}
              onChange={(event) => setAskedOn(event.target.value)}
            />
          </Field.Root>
          <Field.Root>
            <Field.Label>What did they say?</Field.Label>
            <NativeSelect
              value={said ?? ""}
              onChange={({ target: { value } }) =>
                setSaid(value === "yes" || value === "no" ? value : null)
              }
            >
              {Object.entries(SAID_WORDS).map(([value, words]) => (
                <option key={value} value={value}>
                  {words}
                </option>
              ))}
            </NativeSelect>
          </Field.Root>
          {said ? (
            <Field.Root>
              <Field.Label>Day they answered</Field.Label>
              <Input
                type="date"
                min={askedOn}
                max={today}
                value={answeredOn}
                onChange={(event) => setAnsweredOn(event.target.value)}
              />
            </Field.Root>
          ) : null}
          <Checkbox
            label="Count mine, without my name, so others see how long an answer takes. Nothing shows until 5 people do."
            checked={share}
            onCheckedChange={setShare}
          />
          {held ? (
            <div className={styles["moves"]}>
              <ConfirmButton
                label="Delete"
                confirm="Delete this note"
                busy={busy}
                onConfirm={() =>
                  void run(() => onSave({ forget: about.key }), "Deleted")
                }
              />
            </div>
          ) : null}
        </div>
        <Foot
          problem={problem}
          promise="People on this project see this."
          busy={busy}
        />
      </form>
    </Sheet>
  );
}
