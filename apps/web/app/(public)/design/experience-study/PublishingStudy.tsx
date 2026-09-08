"use client";

import { useState } from "react";

import type { StudyProps } from "./study";
import styles from "./Study.module.css";
import { useStepFocus } from "./useStepFocus";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Textarea";

type Publication =
  | { readonly kind: "draft" }
  | { readonly kind: "preview"; readonly text: string }
  | { readonly kind: "published"; readonly text: string };

function PublicExample({ text }: { readonly text: string }) {
  return (
    <article className={styles["publicExample"]}>
      <p className={styles["label"]}>Fictional example · Operator-authored</p>
      <h2>Example Workshop</h2>
      <p className={styles["lede"]}>
        A place to test small physical prototypes.
      </p>
      <h3>Before your visit</h3>
      <p>{text || "No access information supplied."}</p>
      <p>
        Operated by Example Organization. Related independently hosted Events
        retain their own registration rules.
      </p>
    </article>
  );
}

export function PublishingStudy({ direction, condition }: StudyProps) {
  const [access, setAccess] = useState(
    condition === "empty"
      ? ""
      : "Request a visit with the operator. Orientation is required before using equipment.",
  );
  const [publication, setPublication] = useState<Publication>({
    kind: "draft",
  });
  const [published, setPublished] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const headingRef = useStepFocus(step);

  function edit(value: string) {
    setAccess(value);
    setPublication({ kind: "draft" });
    setNotice("Draft changed. Preview again before publishing.");
  }

  function preview() {
    if (!access.trim()) {
      setNotice("Add access instructions before previewing.");
      return;
    }
    setPublication({ kind: "preview", text: access });
    setNotice(
      "Private preview prepared. The existing public version has not changed.",
    );
  }

  async function publish() {
    if (publication.kind !== "preview") {
      return;
    }
    if (condition === "restricted") {
      setNotice(
        "You can preview, but your example grant cannot publish. The draft is retained.",
      );
      return;
    }
    if (conflict) {
      setNotice(
        "A newer operator revision exists. Compare it with your draft before publishing.",
      );
      return;
    }
    setBusy(true);
    setNotice("Publishing the previewed example…");
    if (condition === "slow") {
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
    if (condition === "offline") {
      setNotice(
        "Publication failed. The last public version and your draft are intact. Restore the connection and retry.",
      );
      setBusy(false);
      return;
    }
    setPublished(publication.text);
    setPublication({ kind: "published", text: publication.text });
    setNotice("Example publication complete. No real record changed.");
    setBusy(false);
  }

  const editor = (
    <section className={styles["editor"]}>
      <p className={styles["label"]}>
        Your grant:{" "}
        {condition === "restricted" ? "preview only" : "edit and publish"} ·
        Example Organization only
      </p>
      <Field.Root>
        <Field.Label>Access instructions</Field.Label>
        <Textarea
          rows={5}
          value={access}
          onChange={(event) => edit(event.target.value)}
        />
      </Field.Root>
      <p>
        Private saving and public publication are separate operations. This
        study holds operator drafts only in this tab.
      </p>
      <Button variant="outline" onClick={preview}>
        Preview public version
      </Button>
      <Button
        variant="ghost"
        onClick={() => {
          setConflict(true);
          setNotice("A second operator changed the access requirement.");
        }}
      >
        Simulate conflicting edit
      </Button>
    </section>
  );
  const review = (
    <section className={styles["publication"]}>
      <p className={styles["label"]}>
        {publication.kind === "draft"
          ? "Draft · Preview required"
          : publication.kind === "preview"
            ? "Private preview · Not public"
            : "Published example"}
      </p>
      <PublicExample
        text={publication.kind === "draft" ? access : publication.text}
      />
      {conflict && (
        <div className={styles["conflict"]}>
          <h3>Resolve the changed requirement</h3>
          <p>
            New operator revision: Closed on Mondays. Visits require
            orientation.
          </p>
          <p>Your draft: {access}</p>
          <Button
            variant="outline"
            onClick={() => {
              edit("Closed on Mondays. " + access);
              setConflict(false);
            }}
          >
            Include closure in my draft
          </Button>
        </div>
      )}
      {publication.kind === "preview" && (
        <Button
          variant="continuation"
          disabled={busy}
          onClick={() => void publish()}
        >
          Publish this example
        </Button>
      )}
      {published !== null && (
        <Button
          variant="outline"
          onClick={() => {
            setPublished(null);
            setPublication({ kind: "draft" });
            setNotice("Example withdrawn. Your draft remains available.");
          }}
        >
          Withdraw example publication
        </Button>
      )}
      <p role="status">{notice}</p>
    </section>
  );
  const current = (
    <details className={styles["evidence"]}>
      <summary>Inspect what visitors currently see</summary>
      {published === null ? (
        <p>No published example. Private drafts are excluded.</p>
      ) : (
        <PublicExample text={published} />
      )}
    </details>
  );

  if (direction === "guided") {
    return (
      <section className={styles["guided"]}>
        <p className={styles["label"]}>
          Manage Example Workshop · {step + 1} of 2
        </p>
        <h1 ref={headingRef} tabIndex={-1}>
          {step === 0
            ? "Make the visit conditions clear."
            : "Review the public consequence."}
        </h1>
        {step === 0 ? editor : review}
        {current}
        <div className={styles["actions"]}>
          {step === 0 ? (
            <Button
              variant="continuation"
              onClick={() => {
                preview();
                setStep(1);
              }}
            >
              Continue to review
            </Button>
          ) : (
            <Button variant="outline" onClick={() => setStep(0)}>
              Back to editing
            </Button>
          )}
        </div>
      </section>
    );
  }
  if (direction === "document") {
    return (
      <article className={styles["document"]}>
        <p className={styles["label"]}>Proposed change · Fictional operator</p>
        <h1>Make access explicit.</h1>
        <p>Visitor question: can I come and use the tools?</p>
        {current}
        {editor}
        <h3>The proposed public answer</h3>
        {review}
      </article>
    );
  }
  return (
    <section>
      <header className={styles["opening"]}>
        <p className={styles["label"]}>Manage · Fictional operator</p>
        <h1>Example Workshop</h1>
        <p>Edit what you own. See what everyone else will read.</p>
      </header>
      <div className={styles["workGrid"]}>
        <div>
          {editor}
          {current}
        </div>
        {review}
      </div>
    </section>
  );
}
