"use client";

import { Link, useTransitionRouter } from "next-view-transitions";
import { useState } from "react";

import styles from "@/profile/Instrument.module.css";
import { Move } from "@/profile/parts";
import { ProfileShell } from "@/profile/ProfileShell";
import { teamClient } from "@/teams/client";

/** The link a teammate sent: one press joins, and the link is spent. */
export function JoinTeam({ token }: { token: string }) {
  const router = useTransitionRouter();
  const [working, setWorking] = useState<string | undefined>();
  const [problem, setProblem] = useState<string | null>(null);
  const join = async () => {
    setWorking("Joining");
    setProblem(null);
    try {
      await teamClient.join(token);
      router.push("/app/team");
    } catch (cause) {
      setProblem(
        cause instanceof Error ? cause.message : "That didn't go through.",
      );
    } finally {
      setWorking(undefined);
    }
  };
  return (
    <ProfileShell>
      <div className={styles["teamPage"]}>
        <h1 className={styles["title"]}>You were asked onto a team</h1>
        <p className={styles["statement"]}>
          The team will see your projects shared at Team or wider. Private ones
          stay yours.
        </p>
        <div className={styles["teamStart"]}>
          <Move hint="↵" working={working} onClick={() => void join()}>
            Join the team
          </Move>
          <Link href="/app" className={styles["quiet"]}>
            Not now
          </Link>
        </div>
        {problem ? (
          <p className={styles["statement"]} data-tone="bad" role="alert">
            {problem}
          </p>
        ) : null}
      </div>
    </ProfileShell>
  );
}
