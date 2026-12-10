"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

import { CohortsIllustration } from "./CohortsIllustration";
import styles from "./MapIntroduction.module.css";
import { MAP_PATH } from "./view";

import { Link } from "@/components/common/Link";
import { NextNightDate } from "@/components/public/cohort/NextNightDate";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { ArrowRight, X } from "@/icons";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

const CohortInterestForm = dynamic(
  () =>
    import("@/map/CohortInterestForm").then(
      (module) => module.CohortInterestForm,
    ),
  { loading: () => <p role="status">Loading signup…</p> },
);

const updates = [
  {
    title: "Tuesday nights.",
    description:
      "Startup people and business leaders meet every Tuesday at 469 Franklin.",
    href: WEEKLY_COHORT_NIGHT.path,
    label: "Tuesday nights",
    action: "Explore Tuesday nights",
  },
  {
    title: "Keep what you find.",
    description:
      "Save jobs and events, hear back on what you ask, and get told when something new opens. Just your email.",
    href: "/app",
    label: "Your account",
    action: "Open your work",
  },
] as const;

function UpdatePreview({ step }: { step: number }) {
  if (step === 0) {
    return <CohortsIllustration />;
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
}: {
  animate: boolean;
  onDismiss: () => void;
  returnFocus: RefObject<HTMLInputElement | null>;
}) {
  const [step, setStep] = useState(0);
  const [signupOpen, setSignupOpen] = useState(false);
  const cohortHeadingRef = useRef<HTMLHeadingElement>(null);
  const [moved, setMoved] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const user = useAuthStore((state) => state.user);
  const update = updates[step] ?? updates[0];
  const last = step === updates.length - 1;
  useEffect(() => {
    (step === 0 ? cohortHeadingRef : headingRef).current?.focus({
      preventScroll: true,
    });
  }, [step, signupOpen]);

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
          className={cn(styles["introduction"], "bp-system")}
          initialFocus={cohortHeadingRef}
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
              hidden={step !== 0}
              className={styles["cohortSlide"]}
              data-signup={signupOpen || undefined}
            >
              <div
                className={styles["preview"]}
                data-step="0"
                aria-hidden="true"
              >
                <CohortsIllustration />
              </div>
              <div className={styles["cohortCopy"]}>
                <h2 ref={cohortHeadingRef} tabIndex={-1}>
                  {signupOpen
                    ? "Get Tuesday night updates."
                    : "Tuesday nights."}
                </h2>
                <p>
                  {signupOpen
                    ? "Choose your groups. We’ll email dates and details."
                    : "Small groups for startup people and business leaders to work through challenges and keep projects moving."}
                </p>
                <p className={styles["facts"]}>
                  Free · In person at 469 Franklin
                </p>
                <details className={styles["details"]}>
                  <summary>How it works</summary>
                  <p>
                    <strong>Startup people:</strong> Bring a project or
                    bottleneck. Find useful feedback, connections, and a next
                    step.
                  </p>
                  <p>
                    <strong>Business leaders:</strong> Talk openly about running
                    a business with peers. No selling.
                  </p>
                  <p>
                    Every Tuesday, 6–9 pm, at 469 Franklin. Free; just come.
                    <NextNightDate />
                  </p>
                  <p>
                    Tuesdays don’t work? Sign up to hear about groups on other
                    days too.
                  </p>
                  <Link href={WEEKLY_COHORT_NIGHT.path} onClick={onDismiss}>
                    More about Tuesday nights <ArrowRight aria-hidden />
                  </Link>
                </details>
                {signupOpen ? (
                  <CohortInterestForm compact source="map" cohortGroups={[]} />
                ) : (
                  <>
                    <Button
                      className={styles["signupAction"]}
                      onClick={() => setSignupOpen(true)}
                    >
                      Sign up for updates <ArrowRight aria-hidden />
                    </Button>
                    <p className={styles["signupNote"]}>
                      Every Tuesday, 6–9 pm. Other days are being planned.
                    </p>
                  </>
                )}
              </div>
            </div>
            {step !== 0 ? (
              <div
                key={step}
                className={styles["update"]}
                data-arrive={animate || moved || undefined}
              >
                <div className={styles["destination"]}>
                  <div
                    className={styles["preview"]}
                    data-step={step}
                    aria-hidden="true"
                  >
                    <UpdatePreview step={step} />
                  </div>
                  <div className={styles["copy"]}>
                    <h2 ref={headingRef} tabIndex={-1}>
                      {user ? "Bring your Project." : update.title}
                    </h2>
                    <p>
                      {user
                        ? "An idea, a side project, or something already underway. Start with what you have. Choose what you share."
                        : update.description}
                    </p>
                    {user ? (
                      <Link
                        href={update.href}
                        onClick={onDismiss}
                        className={styles["door"]}
                      >
                        Open your work <ArrowRight aria-hidden />
                      </Link>
                    ) : (
                      <EmailDoorField
                        returnTo={MAP_PATH}
                        actionLabel="Continue with email"
                        className={styles["door"]}
                      />
                    )}
                  </div>
                </div>
              </div>
            ) : null}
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
