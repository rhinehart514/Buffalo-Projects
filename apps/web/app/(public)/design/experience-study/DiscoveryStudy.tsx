"use client";

import { useEffect, useState } from "react";

import type { StudyProps } from "./study";
import styles from "./Study.module.css";
import { useStepFocus } from "./useStepFocus";

import { Button, ButtonLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Textarea";

function FoundryEvidence() {
  return (
    <details className={styles["evidence"]}>
      <summary>Sources and one unresolved conflict</summary>
      <p>Read September 6, 2026. Source publication dates were not shown.</p>
      <p>
        <a
          href="https://www.thefoundrybuffalo.org/makerspaces"
          target="_blank"
          rel="noreferrer"
        >
          The Foundry: makerspace access ↗
        </a>{" "}
        describes orientation, a donation separate from class fees, staff
        confirmation, and booking before attendance.
      </p>
      <p>
        <a
          href="https://www.thefoundrybuffalo.org/techlab"
          target="_blank"
          rel="noreferrer"
        >
          The Foundry: Tech Lab ↗
        </a>{" "}
        lists 3D printers and says reservations require at least eight hours’
        notice. The general page allows supervised Tech Lab access from age 10;
        the Tech Lab page says 14. Confirm with staff for a younger participant.
      </p>
      <p>
        Relevance to a sensor enclosure is our inference. Equipment suitability,
        current slots, materials, cost, and physical accessibility still need
        confirmation. This research does not establish an operator-published
        Buffalo Projects Space.
      </p>
    </details>
  );
}

function PlaceChoice({
  planned,
  select,
}: {
  readonly planned: boolean;
  readonly select: (planned: boolean) => void;
}) {
  return (
    <div className={styles["recordList"]}>
      <Button
        variant="ghost"
        size="content"
        aria-pressed={!planned}
        onClick={() => select(false)}
        className={styles["record"]}
      >
        <span>
          <small>Source-backed place · equipment</small>
          <strong>The Foundry</strong>
          <span>3D printing · Orientation before access</span>
        </span>
        <span aria-hidden="true">→</span>
      </Button>
      <Button
        variant="ghost"
        size="content"
        aria-pressed={planned}
        onClick={() => select(true)}
        className={styles["record"]}
      >
        <span>
          <small>Planning reference</small>
          <strong>469 Franklin</strong>
          <span>No confirmed access or equipment</span>
        </span>
        <span aria-hidden="true">→</span>
      </Button>
    </div>
  );
}

function PlaceDecision({ planned }: { readonly planned: boolean }) {
  if (planned) {
    return (
      <>
        <p className={styles["label"]}>Planning only</p>
        <h2>469 Franklin</h2>
        <p>
          No active Space or confirmed visit is established by the repository
          evidence. This cannot resolve your immediate equipment need.
        </p>
        <ButtonLink
          href="/spaces/469-franklin"
          target="_blank"
          variant="outline"
        >
          Read planning reference ↗
        </ButtonLink>
      </>
    );
  }
  return (
    <>
      <p className={styles["label"]}>A possible place to make it</p>
      <h2>The Foundry</h2>
      <p className={styles["lede"]}>
        Explore a 3D-printed enclosure with the Tech Lab.
      </p>
      <dl className={styles["facts"]}>
        <div>
          <dt>Before visiting</dt>
          <dd>Orientation, donation, staff confirmation, then booking.</dd>
        </div>
        <div>
          <dt>What is not known</dt>
          <dd>
            Whether a suitable slot or printer is available for your work.
          </dd>
        </div>
        <div>
          <dt>Who decides</dt>
          <dd>The Foundry controls access and reservations.</dd>
        </div>
      </dl>
      <FoundryEvidence />
    </>
  );
}

export function DiscoveryStudy({ direction, condition }: StudyProps) {
  const [planned, setPlanned] = useState(false);
  const [step, setStep] = useState(0);
  const headingRef = useStepFocus(step);
  const [intent, setIntent] = useState(
    "I’m making a sensor enclosure and need a first physical prototype.",
  );
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [kept, setKept] = useState(false);
  const [handoff, setHandoff] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(
        `buffalo-experience-study:${direction}:next-step`,
      );
      if (saved !== null) {
        setIntent(saved.slice(0, 4096));
        setKept(true);
        setStatus(
          "Restored your next step from this browser. No reservation is confirmed.",
        );
      }
    } catch {
      setStatus(
        "Could not restore browser storage. Your current intention is still here.",
      );
    }
  }, [direction]);

  async function keep() {
    setBusy(true);
    setStatus("Keeping your next step…");
    if (condition === "slow") {
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
    if (condition === "offline") {
      setStatus(
        "Could not save. Your selection is still here. Restore the connection and retry.",
      );
      setBusy(false);
      return;
    }
    try {
      localStorage.setItem(
        `buffalo-experience-study:${direction}:next-step`,
        intent,
      );
      setKept(true);
      setStatus("Kept on this browser. Nothing was sent to the operator.");
    } catch {
      setStatus(
        "Browser storage is unavailable. Copy your next step before leaving.",
      );
    }
    setBusy(false);
  }

  const actions = (
    <div className={styles["actionArea"]}>
      {!planned && (
        <>
          <ButtonLink
            href="https://www.thefoundrybuffalo.org/techlab"
            target="_blank"
            rel="noreferrer"
            variant="continuation"
            onClick={() => setHandoff(true)}
          >
            Check access with The Foundry ↗
          </ButtonLink>
          <Button variant="outline" disabled={busy} onClick={() => void keep()}>
            {kept ? "Keep updated next step" : "Keep this next step"}
          </Button>
        </>
      )}
      {handoff && (
        <p>Source opened in a new tab. No reservation is confirmed here.</p>
      )}
      {kept && (
        <p>
          Your next step: confirm orientation and printer suitability. Return
          when the operator responds; then update your own work.
        </p>
      )}
      <p role="status">{status}</p>
    </div>
  );

  if (condition === "empty") {
    return (
      <section className={styles["reading"]}>
        <h1>No supported match yet.</h1>
        <p>
          Keep your intention and change a constraint. We cannot infer an
          available place from an empty result.
        </p>
        <Field.Root>
          <Field.Label>What you need</Field.Label>
          <Textarea
            value={intent}
            onChange={(event) => setIntent(event.target.value)}
          />
        </Field.Root>
        <p>
          Switch the test condition to normal to inspect the same intention
          against the source examples.
        </p>
      </section>
    );
  }

  if (direction === "guided") {
    return (
      <section className={styles["guided"]}>
        <p className={styles["label"]}>Find a place · {step + 1} of 3</p>
        <h1 ref={headingRef} tabIndex={-1}>
          {step === 0
            ? "What must this place let you do?"
            : step === 1
              ? "Compare the constraints."
              : "Your next step stays with you."}
        </h1>
        {step === 0 && (
          <>
            <Field.Root>
              <Field.Label>What you need</Field.Label>
              <Textarea
                value={intent}
                onChange={(event) => setIntent(event.target.value)}
              />
            </Field.Root>
            <p>
              No account needed. This prototype uses the two cited examples, not
              a live recommendation engine.
            </p>
          </>
        )}
        {step === 1 && (
          <>
            <PlaceChoice planned={planned} select={setPlanned} />
            <PlaceDecision planned={planned} />
          </>
        )}
        {step === 2 && (
          <>
            <PlaceDecision planned={planned} />
            {actions}
          </>
        )}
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
      <section className={styles["document"]}>
        <p className={styles["label"]}>
          Your intention · {kept ? "Kept on this browser" : "Not saved"}
        </p>
        <h1>A first physical prototype.</h1>
        <Field.Root>
          <Field.Label>What you are trying to make</Field.Label>
          <Textarea
            value={intent}
            onChange={(event) => setIntent(event.target.value)}
          />
        </Field.Root>
        <p className={styles["annotation"]}>
          Prepared from two inspected references. Edit your intention freely;
          this study does not rerun research.
        </p>
        <h3>One plausible route, one unresolved path</h3>
        <PlaceChoice planned={planned} select={setPlanned} />
        <div className={styles["documentEvidence"]}>
          <PlaceDecision planned={planned} />
        </div>
        {actions}
      </section>
    );
  }

  return (
    <section>
      <header className={styles["opening"]}>
        <p className={styles["label"]}>Buffalo · Make a first prototype</p>
        <h1>
          Find the place.
          <br />
          Know the way in.
        </h1>
        <p>Inspect the conditions before deciding where to go.</p>
      </header>
      <div className={styles["connected"]}>
        <div>
          <h3>Two different possibilities</h3>
          <PlaceChoice planned={planned} select={setPlanned} />
          <p className={styles["annotation"]}>
            Geography can help with travel after fit is established. Neither
            distance nor a pin proves access.
          </p>
        </div>
        <article className={styles["decision"]}>
          <PlaceDecision planned={planned} />
          {actions}
        </article>
      </div>
    </section>
  );
}
