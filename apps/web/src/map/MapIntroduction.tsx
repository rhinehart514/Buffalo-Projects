"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

import { CohortsIllustration } from "./CohortsIllustration";
import styles from "./MapIntroduction.module.css";
import { OrganizationIllustration } from "./OrganizationIllustration";

import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { ArrowRight, X } from "@/icons";

const updates = [
  {
    title: "Introducing Cohorts.",
    description:
      "Interest is open for startup and business leader cohorts at 469 Franklin. You can also create your own cohort for free.",
    href: "/?cohorts",
    label: "Cohorts",
    action: "Explore cohorts",
  },
  {
    title: "Your organization.",
    description:
      "Make what you offer easier to find. Manage your organization, its openings, and its Spaces.",
    href: "/organizations",
    label: "Organizations",
    action: "Explore organizations",
  },
  {
    title: "Bring your Project.",
    description:
      "An idea, a side project, or something already underway. Start with what you have. Choose what you share.",
    href: "/app",
    label: "Your work",
    action: "Open your work",
  },
] as const;

function UpdatePreview({ step }: { step: number }) {
  if (step === 0) {
    return <CohortsIllustration />;
  }
  if (step === 1) {
    return <OrganizationIllustration />;
  }
  return (
    <div className={styles["project"]}>
      <Image
        src="/images/release/bring-your-project.png"
        alt=""
        width={1254}
        height={1254}
        sizes="(max-width: 432px) calc(100vw - 80px), 320px"
        className={styles["projectImage"]}
      />
    </div>
  );
}

export function MapIntroduction({
  animate,
  onDismiss,
  returnFocus,
  onCohorts,
}: {
  onCohorts: () => void;
  animate: boolean;
  onDismiss: () => void;
  returnFocus: RefObject<HTMLInputElement | null>;
}) {
  const [step, setStep] = useState(0);
  const [moved, setMoved] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const update = updates[step] ?? updates[0];
  const last = step === updates.length - 1;
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  function selectStep(next: number) {
    setMoved(true);
    setStep(next);
  }

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) {
          onDismiss();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className={styles["backdrop"]} />
        <Dialog.Popup
          className={`${styles["introduction"]} bp-system`}
          initialFocus={headingRef}
          finalFocus={returnFocus}
        >
          <Dialog.Title className="sr-only">
            A new chapter for Buffalo Projects.
          </Dialog.Title>
          <section aria-label="A new chapter for Buffalo Projects.">
            <Button
              variant="ghost"
              size="icon"
              className={styles["close"]}
              onClick={onDismiss}
              aria-label="Dismiss introduction"
            >
              <X aria-hidden />
            </Button>
            <div
              key={step}
              className={styles["update"]}
              data-arrive={animate || moved || undefined}
            >
              <Link
                href={update.href}
                onClick={(event) => {
                  if (step === 0) {
                    event.preventDefault();
                    onCohorts();
                  } else {
                    onDismiss();
                  }
                }}
                className={styles["destination"]}
                aria-label={update.action}
              >
                <div
                  className={styles["preview"]}
                  data-step={step}
                  aria-hidden="true"
                >
                  <UpdatePreview step={step} />
                </div>
                <div className={styles["copy"]}>
                  <h2 ref={headingRef} tabIndex={-1}>
                    {update.title}
                  </h2>
                  <p>{update.description}</p>
                </div>
              </Link>
            </div>
            <footer className={styles["footer"]}>
              <nav className={styles["progress"]} aria-label="Release updates">
                {updates.map((entry, index) => (
                  <Button
                    key={entry.label}
                    variant="ghost"
                    size="content"
                    className={styles["dot"]}
                    aria-label={`Show ${entry.label}`}
                    aria-current={step === index ? "step" : undefined}
                    onClick={() => selectStep(index)}
                  >
                    <span className={styles["dotMarker"]} />
                  </Button>
                ))}
              </nav>
              <div className={styles["actions"]}>
                {!last ? (
                  <Button variant="ghost" size="content" onClick={onDismiss}>
                    Skip
                  </Button>
                ) : null}
                <Button
                  variant="primary"
                  size="content"
                  onClick={() => (last ? onDismiss() : selectStep(step + 1))}
                >
                  {last ? "Done" : "Next"}
                  {!last ? <ArrowRight aria-hidden /> : null}
                </Button>
              </div>
            </footer>
          </section>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
