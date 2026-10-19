import type { Metadata } from "next";

import styles from "../WorkIndex.module.css";

import { TeamStatus } from "@/projectStatus/ui/TeamStatus";

export const metadata: Metadata = {
  title: "Your projects",
  robots: { index: false, follow: false },
};

export default function TeamPage() {
  return (
    <div className={styles["page"]}>
      <header className={styles["header"]}>
        <div>
          <p className={styles["eyebrow"]}>Team</p>
          <h1 className={styles["title"]}>Your projects</h1>
          <p className={styles["intro"]}>
            Where each one stands, what is stuck and on whom, and what needs you
            first.
          </p>
        </div>
      </header>
      <TeamStatus />
    </div>
  );
}
