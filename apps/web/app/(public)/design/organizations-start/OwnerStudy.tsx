"use client";

import { useEffect, useRef, useState } from "react";

import { OrganizationContent } from "./OrganizationContent";
import type { Direction } from "./study";
import styles from "./Study.module.css";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Textarea";
import type { PublicMapItem } from "@/map/types";

type Stage = "edit" | "preview" | "published" | "error";

export function OwnerStudy({
  organization,
  direction,
  onBack,
}: {
  readonly organization: PublicMapItem;
  readonly direction: Direction;
  readonly onBack: () => void;
}) {
  const [description, setDescription] = useState(organization.summary);
  const [stage, setStage] = useState<Stage>("edit");
  const [restricted, setRestricted] = useState(false);
  const [failNext, setFailNext] = useState(false);
  const statusRef = useRef<HTMLDivElement>(null);
  const previousStage = useRef(stage);
  useEffect(() => {
    if (previousStage.current !== stage) {
      statusRef.current?.focus();
      previousStage.current = stage;
    }
  }, [stage]);
  const preview = stage === "preview" || stage === "published";
  const showBeside = direction !== "directory";
  return (
    <section
      className={styles["owner"]}
      data-direction={direction}
      aria-label="Organization owner preview"
    >
      <header className={styles["ownerHeader"]}>
        <Button variant="ghost" onClick={onBack}>
          ← Public profile
        </Button>
        <p>Owner preview · Nothing is sent or published</p>
      </header>
      <div className={styles["ownerLayout"]}>
        <div className={styles["editor"]}>
          <p className={styles["kicker"]}>
            {stage === "published" ? "Preview updated" : "Your organization"}
          </p>
          <h2>{organization.title}</h2>
          <p className={styles["summary"]}>
            Give people a useful introduction. Your jobs keep their original
            source.
          </p>
          <div className={styles["editSteps"]} aria-label="Publication steps">
            <span data-current={!preview}>1. Edit</span>
            <span data-current={stage === "preview"}>2. Preview</span>
            <span data-current={stage === "published"}>3. Publish</span>
          </div>
          {restricted ? (
            <div
              className={styles["notice"]}
              role="status"
              ref={statusRef}
              tabIndex={-1}
            >
              <h3>Access needs approval</h3>
              <p>
                You can explore the public page. An approved organization role
                is required to change it. Your draft is retained in this
                preview.
              </p>
            </div>
          ) : (
            <>
              {!preview ? (
                <Field.Root>
                  <Field.Label>What should people know?</Field.Label>
                  <Textarea
                    value={description}
                    onChange={(event) => {
                      setDescription(event.target.value);
                      setStage("edit");
                    }}
                    rows={7}
                    maxLength={1200}
                  />
                  <Field.Description>
                    Describe what you do and how people can take part. Edits
                    stay in this preview until you leave or reload.
                  </Field.Description>
                </Field.Root>
              ) : null}
              <div
                className={styles["notice"]}
                role="status"
                ref={statusRef}
                tabIndex={-1}
              >
                {stage === "edit"
                  ? "Draft · The public page has not changed."
                  : stage === "preview"
                    ? "Review exactly what people would see before publishing."
                    : stage === "error"
                      ? "Could not publish this preview. Your text is still here. Retry when you’re ready."
                      : "Published in this preview only. No organization record was changed."}
              </div>
              <div className={styles["editorActions"]}>
                {preview ? (
                  <Button variant="outline" onClick={() => setStage("edit")}>
                    Keep editing
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    disabled={!description.trim()}
                    onClick={() => setStage("preview")}
                  >
                    {stage === "error" ? "Review and retry" : "Preview changes"}{" "}
                    →
                  </Button>
                )}
                {stage === "preview" ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setStage(failNext ? "error" : "published");
                      setFailNext(false);
                    }}
                  >
                    Publish in preview
                  </Button>
                ) : null}
              </div>
            </>
          )}
          <details className={styles["testControls"]}>
            <summary>Test access and recovery</summary>
            <Button
              variant="outline"
              onClick={() => setRestricted(!restricted)}
            >
              {restricted ? "Restore editing access" : "Show access pending"}
            </Button>
            <Button
              variant="outline"
              disabled={restricted}
              aria-pressed={failNext}
              onClick={() => setFailNext(!failNext)}
            >
              {failNext ? "Next publish will fail" : "Make next publish fail"}
            </Button>
          </details>
        </div>
        {(showBeside || preview) && !restricted ? (
          <div className={styles["publicPreview"]}>
            <p className={styles["previewLabel"]}>
              Public preview{" "}
              <span>{preview ? "Ready to review" : "Updates as you type"}</span>
            </p>
            <OrganizationContent
              organization={organization}
              description={description}
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}
