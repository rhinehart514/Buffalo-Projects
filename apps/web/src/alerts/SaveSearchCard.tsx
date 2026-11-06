"use client";

import Link from "next/link";

import { AlertEmailVerification } from "./AlertEmailVerification";
import type { requestEmailAlert } from "./client";
import { MANAGE_ALERTS_PATH } from "./contracts";
import { EmailAlertForm } from "./EmailAlertForm";
import styles from "./SaveSearchCard.module.css";
import { useSaveSearchDependencies } from "./saveSearchClient";
import {
  useSaveSearchState,
  saveSearchLabel,
  type SaveSearchDependencies,
} from "./saveSearchState";

import { Button } from "@/components/ui/Button";
import { BellSimple } from "@/icons";
import type { PublicMapLayer } from "@/map/types";

export function SaveSearchCardContent({
  query,
  layers,
  sendVerification,
  requestEmail,
  ...dependencies
}: {
  query: string;
  layers: readonly PublicMapLayer[];
  sendVerification?: () => Promise<void>;
  requestEmail?: typeof requestEmailAlert;
} & SaveSearchDependencies) {
  const { outcome, save } = useSaveSearchState(query, layers, dependencies);
  const saved = outcome.status === "saved";
  if (dependencies.signedOut) {
    return (
      <div className={styles["card"]}>
        <span className={styles["icon"]} aria-hidden>
          <BellSimple />
        </span>
        <span className={styles["body"]}>
          <strong>Email me new matches</strong>
          <span className={styles["meta"]}>
            Get an email when a match for this search is posted.
          </span>
          <EmailAlertForm
            query={query}
            layers={layers}
            onSignIn={() => void save({ toasts: false })}
            {...(requestEmail ? { request: requestEmail } : {})}
          />
        </span>
      </div>
    );
  }
  return (
    <div className={styles["card"]}>
      <span className={styles["icon"]} aria-hidden>
        <BellSimple weight={saved ? "fill" : "regular"} />
      </span>
      <span className={styles["body"]}>
        <strong>{saved ? "Search saved" : "Save this search"}</strong>
        <span className={styles["meta"]} role="status">
          {outcome.status === "idle"
            ? "Get an email when a match is posted."
            : saved
              ? outcome.verified
                ? "New matches arrive by email."
                : ""
              : saveSearchLabel(outcome)}
        </span>
        {saved && !outcome.verified ? (
          <AlertEmailVerification
            email={dependencies.viewer?.email ?? null}
            send={sendVerification}
          />
        ) : null}
        {saved || (outcome.status === "error" && outcome.full) ? (
          <Link className={styles["manage"]} href={MANAGE_ALERTS_PATH}>
            Manage alerts in Settings
          </Link>
        ) : null}
      </span>
      {saved ? null : (
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => void save({ toasts: false })}
          disabled={outcome.status === "saving"}
        >
          {outcome.status === "error" ? "Try again" : "Save"}
        </Button>
      )}
    </div>
  );
}

/** Below search results: save the answered search as an email alert. */
export function SaveSearchCard({
  query,
  layers,
}: {
  query: string;
  layers: readonly PublicMapLayer[];
}) {
  return (
    <SaveSearchCardContent
      query={query}
      layers={layers}
      {...useSaveSearchDependencies()}
    />
  );
}
