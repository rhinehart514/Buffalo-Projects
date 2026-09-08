"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

import type { StudyProps } from "./study";
import styles from "./Study.module.css";
import { useStepFocus } from "./useStepFocus";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Textarea";

const keptWorkSchema = z.object({
  version: z.literal(1),
  note: z.string(),
  summary: z.string(),
});
type Sharing = "private" | "preview" | "shared";

function ShareSummary({
  summary,
  sharing,
  onSharing,
}: {
  readonly summary: string;
  readonly sharing: Sharing;
  readonly onSharing: (sharing: Sharing) => void;
}) {
  return (
    <section className={styles["publication"]}>
      <h3>Only this summary can be shared</h3>
      <p>{summary || "Add a summary before sharing."}</p>
      <p>Private notes, source searches, and your profile are excluded.</p>
      {sharing === "private" && (
        <Button
          variant="outline"
          disabled={!summary.trim()}
          onClick={() => onSharing("preview")}
        >
          Preview summary
        </Button>
      )}
      {sharing === "preview" && (
        <>
          <p className={styles["label"]}>
            Private preview · Anyone with the example link could read this
            summary
          </p>
          <Button variant="continuation" onClick={() => onSharing("shared")}>
            Create example share link
          </Button>
          <Button variant="ghost" onClick={() => onSharing("private")}>
            Cancel sharing
          </Button>
        </>
      )}
      {sharing === "shared" && (
        <>
          <p role="status">
            Example link active in this session. No public URL was created.
          </p>
          <Button variant="outline" onClick={() => onSharing("private")}>
            Withdraw example link
          </Button>
        </>
      )}
    </section>
  );
}

export function WorkStudy({ direction, condition }: StudyProps) {
  const [note, setNote] = useState(
    condition === "empty"
      ? ""
      : "Test a cardboard enclosure before ordering a print. Keep the battery accessible.",
  );
  const [summary, setSummary] = useState(
    "A repairable enclosure for a neighborhood temperature sensor.",
  );
  const [sharing, setSharing] = useState<Sharing>("private");
  const [sharedSummary, setSharedSummary] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const headingRef = useStepFocus(step);
  const [progress, setProgress] = useState("Working");
  const storageKey = `buffalo-experience-study:${direction}:work:v1`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) {
        return;
      }
      const parsed = keptWorkSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) {
        setStatus(
          "Saved example has an unsupported format. It has not been overwritten.",
        );
        return;
      }
      setNote(parsed.data.note);
      setSummary(parsed.data.summary);
      setStatus("Restored your saved example from this browser.");
    } catch {
      setStatus("Could not read browser storage. Keep a copy before leaving.");
    }
  }, [storageKey]);

  async function save() {
    if (condition === "restricted") {
      setStatus(
        "Read-only access. Your edits remain here; ask an owner for edit access.",
      );
      return;
    }
    setBusy(true);
    setStatus("Saving your private example…");
    if (condition === "slow") {
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
    if (condition === "offline") {
      setStatus(
        "Not saved. Your draft is still here. Restore the connection and retry.",
      );
      setBusy(false);
      return;
    }
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ version: 1, note, summary }),
      );
      setStatus(
        "Saved on this browser. Private example; no account or public profile created.",
      );
    } catch {
      setStatus(
        "Could not save in this browser. Copy the draft before leaving.",
      );
    }
    setBusy(false);
  }

  function download() {
    const blob = new Blob(
      [`# Sensor enclosure\n\n${summary}\n\n## Private notes\n\n${note}\n`],
      { type: "text/markdown" },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "sensor-enclosure-example.md";
    link.click();
    URL.revokeObjectURL(url);
  }

  const change = (
    <section className={styles["change"]}>
      <p className={styles["label"]}>
        Since you last worked · Scenario fixture
      </p>
      <h3>The first decision is still material.</h3>
      <p>
        You have not recorded a printer-fit check. The next useful move is to
        confirm dimensions and material limits with the operator.
      </p>
      <p>No live monitoring or source change is claimed.</p>
      <div className={styles["choices"]}>
        {["Working", "Stuck", "Finished"].map((value) => (
          <Button
            key={value}
            variant="outline"
            aria-pressed={progress === value}
            onClick={() => setProgress(value)}
          >
            {value}
          </Button>
        ))}
      </div>
      <p role="status">
        {progress === "Stuck"
          ? "What is blocking you? Add it to your private note."
          : progress === "Finished"
            ? "Finished for now. Your notes remain available."
            : "Your next move remains yours to choose."}
      </p>
    </section>
  );
  const editor = (
    <section className={styles["editor"]}>
      <Field.Root>
        <Field.Label>Private working note</Field.Label>
        <Textarea
          rows={5}
          value={note}
          onChange={(event) => {
            setNote(event.target.value);
            setStatus("Unsaved changes. Save this example or download a copy.");
          }}
        />
      </Field.Root>
      <Field.Root>
        <Field.Label>Shareable summary</Field.Label>
        <Textarea
          rows={2}
          value={summary}
          onChange={(event) => {
            setSummary(event.target.value);
            setStatus("Unsaved changes. Save this example or download a copy.");
            if (sharing === "preview") {
              setSharing("private");
            }
          }}
        />
      </Field.Root>
      <p>
        Edits invalidate a pending preview. An active example keeps its
        previously shared summary until you withdraw it.
      </p>
      <div className={styles["actions"]}>
        <Button
          variant="continuation"
          disabled={busy}
          onClick={() => void save()}
        >
          Save private example
        </Button>
        <Button variant="outline" onClick={download}>
          Download your work
        </Button>
      </div>
      <p role="status">{status}</p>
    </section>
  );
  const share = (
    <ShareSummary
      summary={sharing === "shared" ? sharedSummary : summary}
      sharing={sharing}
      onSharing={(next) => {
        if (next === "shared") {
          setSharedSummary(summary);
        }
        setSharing(next);
      }}
    />
  );

  if (direction === "guided") {
    return (
      <section className={styles["guided"]}>
        <p className={styles["label"]}>
          Sensor enclosure · Private · {step + 1} of 3
        </p>
        <h1 ref={headingRef} tabIndex={-1}>
          {step === 0
            ? "Where did you leave it?"
            : step === 1
              ? "Develop the next version."
              : "Choose what leaves."}
        </h1>
        {step === 0 ? change : step === 1 ? editor : share}
        <div className={styles["actions"]}>
          {step > 0 && (
            <Button variant="outline" onClick={() => setStep(step - 1)}>
              Back
            </Button>
          )}
          {step < 2 && (
            <Button variant="continuation" onClick={() => setStep(step + 1)}>
              Continue
            </Button>
          )}
        </div>
      </section>
    );
  }
  if (direction === "document") {
    return (
      <article className={styles["document"]}>
        <p className={styles["label"]}>Your work · Private example</p>
        <h1>Sensor enclosure</h1>
        <p className={styles["lede"]}>
          A small object you can open, repair, and make again.
        </p>
        {editor}
        <details className={styles["evidence"]}>
          <summary>Decision context and progress</summary>
          {change}
        </details>
        {share}
      </article>
    );
  }
  return (
    <section>
      <header className={styles["opening"]}>
        <p className={styles["label"]}>Your work · Private example</p>
        <h1>Sensor enclosure</h1>
        <p>Keep the work close to the decision that moves it.</p>
      </header>
      <div className={styles["workGrid"]}>
        <div>
          {editor}
          {share}
        </div>
        <aside>{change}</aside>
      </div>
    </section>
  );
}
