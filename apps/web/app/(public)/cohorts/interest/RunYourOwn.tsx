"use client";

import Link from "next/link";
import { useId, useState } from "react";

import styles from "./CohortSignup.module.css";

import { Button } from "@/components/ui/Button";
import { ArrowRight } from "@/icons";

export function RunYourOwn() {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <section className={styles["host"]} aria-label="Run your own cohort">
      <Button
        variant="ghost"
        size="content"
        className={styles["trigger"]}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
      >
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M4 10h12"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M10 4v12"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            className={styles["vertical"]}
          />
        </svg>
        Run your own
      </Button>
      <div
        id={id}
        className={styles["disclosure"]}
        data-open={open}
        inert={!open}
        aria-hidden={!open}
      >
        <div className={styles["clip"]}>
          <div className={styles["hostContent"]}>
            <p>
              Choose who it’s for and how you’ll meet. Create a cohort, invite
              people, and manage meetings. Free.
            </p>
            <Link
              href="/manage/cohorts?create=1"
              className={styles["hostLink"]}
            >
              Create your cohort <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
