"use client";

import { useState } from "react";

import styles from "./Instrument.module.css";

import { ensureOwnBuilder } from "@/builders/ensureBuilder";
import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";

/** What a screen says when it has no table to show yet. */
export function Standby({
  status,
  what = "your projects",
  detail,
  exits = false,
  onRetry,
}: {
  status: "loading" | "error" | "no-profile";
  /** What this screen reads, as it is named when it fails: "your calls". */
  what?: string;
  /** One line on what went wrong, when it is known. */
  detail?: string | null | undefined;
  /** Offer the screens that don't need this read, when it can't be had. */
  exits?: boolean;
  onRetry?: () => void;
}) {
  if (status === "loading") {
    // The loaded screen's own header, so nothing moves when the read lands.
    return (
      <div
        className={styles["header"]}
        role="status"
        aria-busy="true"
        data-loading=""
      >
        <div className={styles["headerTitle"]}>
          <h1 className={styles["title"]}>Loading {what}</h1>
        </div>
      </div>
    );
  }
  return (
    <div
      className={styles["states"]}
      role={status === "error" ? "alert" : "status"}
    >
      {status === "error" ? (
        <>
          {/* Blame the connection only when the browser says it is offline. */}
          {typeof navigator !== "undefined" && !navigator.onLine ? (
            <>
              <h1 className={styles["statement"]}>You’re offline.</h1>
              <p className={styles["muted"]}>Reconnect, then try again.</p>
            </>
          ) : (
            <>
              <h1 className={styles["statement"]}>Couldn’t load {what}.</h1>
              <p className={styles["muted"]}>
                {detail ? `${detail} ` : ""}Nothing was lost.
              </p>
            </>
          )}
          <div className={styles["actions"]}>
            {onRetry ? (
              <Button variant="move" onClick={onRetry}>
                Try again
              </Button>
            ) : null}
            {exits ? (
              <>
                <Link href="/agents" className={styles["quiet"]}>
                  Agents
                </Link>
                <Link href="/app/settings" className={styles["quiet"]}>
                  Settings
                </Link>
              </>
            ) : null}
          </div>
        </>
      ) : (
        <>
          <h1 className={styles["statement"]}>
            You manage a page, but have no profile of your own.
          </h1>
          <p className={styles["muted"]}>
            Add one and your projects start here.
          </p>
          <AddOwnProfile />
        </>
      )}
    </div>
  );
}

/** Makes the person's own Builder here, then opens their projects. */
function AddOwnProfile() {
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);

  async function add() {
    setWorking(true);
    setFailed(false);
    const made = await ensureOwnBuilder().catch(() => false);
    if (made) {
      window.location.assign("/app");
      return;
    }
    setFailed(true);
    setWorking(false);
  }

  return (
    <>
      <div className={styles["actions"]}>
        <Button
          variant="move"
          working={working ? "Adding" : undefined}
          onClick={() => void add()}
        >
          Add your profile
        </Button>
      </div>
      {failed ? (
        <p className={styles["muted"]} role="alert">
          That didn’t go through. Try again.
        </p>
      ) : null}
    </>
  );
}
