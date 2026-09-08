"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

import styles from "./MapIntroduction.module.css";

import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { ArrowRight, Buildings, Lock, X } from "@/icons";

const updates = [
  {
    title: "Meet 469 Franklin.",
    description:
      "Our first flagship Space. Independently operated, with planning underway.",
    href: "/spaces/469-franklin",
    label: "Spaces",
    action: "Meet the Space",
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
    title: "Start a Project.",
    description:
      "Start with a description, a link, or a repo. Develop a private Project and choose what to share.",
    href: "/app",
    label: "Your work",
    action: "Open your work",
  },
] as const;

function UpdatePreview({ step }: { step: number }) {
  if (step === 0) {
    return (
      <Image
        src="/images/release/469-franklin.webp"
        alt=""
        fill
        sizes="(max-width: 432px) calc(100vw - 48px), 384px"
        className={styles["spaceImage"]}
        priority
      />
    );
  }
  if (step === 1) {
    return (
      <div className={styles["organization"]}>
        <Buildings />
        <strong>Your organization</strong>
        <div>
          <span>Jobs</span>
          <span>Events</span>
          <span>Spaces</span>
        </div>
      </div>
    );
  }
  return (
    <div className={styles["project"]}>
      <span>
        <Lock /> Private Project
      </span>
      <strong>
        Start with
        <br />
        what you have.
      </strong>
      <small>A description, a link, a repo.</small>
    </div>
  );
}

export function MapIntroduction({
  animate,
  onDismiss,
  returnFocus,
}: {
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
                onClick={onDismiss}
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
