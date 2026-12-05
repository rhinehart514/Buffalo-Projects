"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Link } from "@/components/common/Link";
import { FormPage } from "@/components/patterns/FormPage";
import { Button } from "@/components/ui/Button";
import styles from "@/profile/Instrument.module.css";
import { teamClient } from "@/teams/client";
import { TEAM_INVITE_DAYS } from "@/teams/contracts";
import type { InviteFrom } from "@/teams/view";

/** The link a teammate sent: one press joins, and the link is spent. */
export function JoinTeam({
  token,
  from,
}: {
  token: string;
  /** Whose team and who asked; null once the link is spent or has run out. */
  from: InviteFrom | null;
}) {
  const router = useRouter();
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
    // Nothing above this screen draws a main landmark, so it draws its own.
    <main id="main-content">
      <FormPage width="narrow">
        <div data-instrument className="flex flex-col gap-6">
          {from ? (
            <>
              <h1 className={styles["title"]}>
                {from.invitedBy} asked you onto {from.team}
              </h1>
              <p className={styles["statement"]}>
                The team will see your projects shared at Team or wider. Private
                ones stay yours.
              </p>
            </>
          ) : (
            <>
              <h1 className={styles["title"]}>This invite has ended</h1>
              <p className={styles["statement"]}>
                Someone already used it, or it ran out after {TEAM_INVITE_DAYS}{" "}
                days. Ask whoever sent it for a new one.
              </p>
            </>
          )}
          <div className={styles["teamStart"]}>
            {from ? (
              <>
                <Button
                  variant="move"
                  hint="↵"
                  working={working}
                  onClick={() => void join()}
                >
                  Join {from.team}
                </Button>
                <Link href="/app" className={styles["quiet"]}>
                  Not now
                </Link>
              </>
            ) : (
              <Link href="/app" className={styles["quiet"]}>
                Go to your projects
              </Link>
            )}
          </div>
          {problem ? (
            <p className={styles["statement"]} data-tone="bad" role="alert">
              {problem}
            </p>
          ) : null}
        </div>
      </FormPage>
    </main>
  );
}
