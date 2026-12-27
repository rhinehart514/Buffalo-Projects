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
  PRODUCT_LABELS,
  type Product,
  PRODUCTS,
} from "@/openings/contracts";
import { devicePlan } from "@/plan/devicePlan";
import {
  type ScoutAnswer,
  scoutAnswerInputSchema,
  type ScoutLook,
  type ScoutLookInput,
  scoutLookSchema,
  type ScoutMove,
} from "@/scout/contracts";
import { todayIso } from "@/time/buffaloDate";

/*
 * The two things a person tells a project's scout: what to look for, and who
 * they asked. Both are their own words and days; neither is sent to anyone.
 */

/** The plan carries these itself, so nobody picks them. */
const ON_PLAN: readonly OpeningKind[] = ["step", "place"];
const CHOICES = OPENING_KINDS.filter((kind) => !ON_PLAN.includes(kind));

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
    look?.kinds ?? ["class", "money"],
  );
  const [product, setProduct] = useState<Product | null>(
    // Started at /sell with no account: the same plan, carried over.
    look ? look.product : devicePlan().product,
  );
  const [by, setBy] = useState((look ?? devicePlan()).by ?? "");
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
      product,
      by: product && by ? by : null,
      // Without a product there is no plan to carry the places.
      kinds: product
        ? [...kinds.filter((kind) => !ON_PLAN.includes(kind)), "place"]
        : kinds,
      goods: look?.goods ?? null,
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
          <Field.Root>
            <Field.Label>What will you sell?</Field.Label>
            <NativeSelect
              value={product ?? ""}
              onChange={({ target: { value } }) =>
                setProduct(PRODUCTS.find((each) => each === value) ?? null)
              }
            >
              <option value="">Nothing yet</option>
              {PRODUCTS.map((each) => (
                <option key={each} value={each}>
                  {PRODUCT_LABELS[each]}
                </option>
              ))}
            </NativeSelect>
            <Field.Description>
              This makes your plan: what to do first, how long it takes and
              where to sell.
            </Field.Description>
          </Field.Root>
          {product ? (
            <Field.Root>
              <Field.Label>When do you want to be selling?</Field.Label>
              <Input
                type="date"
                min={todayIso()}
                value={by}
                onChange={(event) => setBy(event.target.value)}
              />
              <Field.Description>
                Leave it empty if any day works.
              </Field.Description>
            </Field.Root>
          ) : null}
          <fieldset className={styles["kinds"]}>
            <legend className={styles["label"]}>Also look for</legend>
            {(product ? CHOICES : OPENING_KINDS).map((kind) => (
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
          {kinds.includes("buyer") || kinds.includes("bid") ? (
            <Field.Root>
              <Field.Label>What would they buy from you?</Field.Label>
              <Input
                value={buyerWords}
                placeholder="mural, sign painting"
                onChange={(event) => setBuyerWords(event.target.value)}
              />
              <Field.Description>
                Matched to what public agencies here bought before, and to
                public work open now.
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
/** A step can be finished without anyone saying yes, such as a course. */
const STEP_WORDS = {
  "": "Nothing yet",
  yes: "It’s done, or they said yes",
  no: "They said no",
} as const;

export function AskedSheet({
  about,
  held,
  counted = true,
  onSave,
  onClose,
}: {
  about: { readonly key: string; readonly title: string };
  held: Omit<ScoutAnswer, "mine" | "kind"> | undefined;
  /** False where nothing leaves this device, so there is nothing to share. */
  counted?: boolean;
  onSave: (move: ScoutMove) => Promise<void>;
  onClose: () => void;
}) {
  const today = todayIso();
  const [askedOn, setAskedOn] = useState(held?.askedOn ?? today);
  const [said, setSaid] = useState<ScoutAnswer["said"]>(held?.said ?? null);
  const [answeredOn, setAnsweredOn] = useState(held?.answeredOn ?? today);
  const [share, setShare] = useState(held?.share ?? false);
  const [note, setNote] = useState(held?.note ?? "");
  const step = about.key.startsWith("step:");
  const { busy, problem, setProblem, run } = useSave(onClose);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const typed = scoutAnswerInputSchema.safeParse({
      key: about.key,
      askedOn,
      said,
      answeredOn: said ? answeredOn : null,
      note: note.trim() || null,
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
            <Field.Label>
              {step ? "Day you started or sent it" : "Day you asked"}
            </Field.Label>
            <Input
              type="date"
              max={today}
              value={askedOn}
              onChange={(event) => setAskedOn(event.target.value)}
            />
          </Field.Root>
          <Field.Root>
            <Field.Label>
              {step ? "What came back?" : "What did they say?"}
            </Field.Label>
            <NativeSelect
              value={said ?? ""}
              onChange={({ target: { value } }) =>
                setSaid(value === "yes" || value === "no" ? value : null)
              }
            >
              {Object.entries(step ? STEP_WORDS : SAID_WORDS).map(
                ([value, words]) => (
                  <option key={value} value={value}>
                    {words}
                  </option>
                ),
              )}
            </NativeSelect>
          </Field.Root>
          {said ? (
            <Field.Root>
              <Field.Label>
                {step ? "Day it was done or answered" : "Day they answered"}
              </Field.Label>
              <Input
                type="date"
                min={askedOn}
                max={today}
                value={answeredOn}
                onChange={(event) => setAnsweredOn(event.target.value)}
              />
            </Field.Root>
          ) : null}
          <Field.Root>
            <Field.Label>Anything they told you</Field.Label>
            <Input
              value={note}
              maxLength={280}
              placeholder="A price, a condition, who to call back"
              onChange={(event) => setNote(event.target.value)}
            />
          </Field.Root>
          {counted ? (
            <Checkbox
              label="Count mine, without my name, so others see how long an answer takes. Nothing shows until 5 people do."
              checked={share}
              onCheckedChange={setShare}
            />
          ) : null}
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
          promise={
            counted
              ? "People on this project see this."
              : "Kept on this device only."
          }
          busy={busy}
        />
      </form>
    </Sheet>
  );
}
