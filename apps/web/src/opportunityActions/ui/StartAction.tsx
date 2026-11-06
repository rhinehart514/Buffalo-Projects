"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

import type { ActionOpportunity, OpportunityVerification } from "../contracts";

import { matchesResponse, startResponse } from "./data";
import styles from "./OpportunityActions.module.css";

import { Button, ButtonLink } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/Select";
import { authenticatedJsonRequest as buildingRequest } from "@/lib/http/authenticatedJsonRequest";
import { useAuthStore } from "@/stores/authStore";

export function StartAction({
  opportunity,
  verification,
  send = buildingRequest,
}: {
  opportunity: ActionOpportunity;
  verification: OpportunityVerification;
  send?: typeof buildingRequest;
}) {
  const uid = useAuthStore((state) => state.user?.uid);
  return (
    <StartSession
      key={uid ?? "visitor"}
      uid={uid}
      opportunity={opportunity}
      verification={verification}
      send={send}
    />
  );
}
function StartSession({
  uid,
  opportunity,
  verification,
  send,
}: {
  uid: string | undefined;
  opportunity: ActionOpportunity;
  verification: OpportunityVerification;
  send: typeof buildingRequest;
}) {
  const [projectTitle, setProjectTitle] = useState(opportunity.title);
  const [projectId, setProjectId] = useState("");
  const [matches, setMatches] = useState<
    ReturnType<typeof matchesResponse.parse>["matches"]
  >([]);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [journeyId, setJourneyId] = useState<string | null>(null);
  const mounted = useRef(true);
  const writing = useRef(false);
  const available = verification.status === "verified";
  useEffect(() => {
    mounted.current = true;
    let current = true;
    if (uid && available) {
      void send("/api/opportunity-actions/matches", matchesResponse)
        .then((result) => {
          if (current) {
            setMatches(
              result.matches.filter(
                (item) => item.opportunityId === opportunity.id,
              ),
            );
          }
        })
        .catch(() => {
          if (current) {
            setMatchError(
              "Project suggestions are unavailable. You can still start a new private project.",
            );
          }
        });
    }
    return () => {
      current = false;
      mounted.current = false;
    };
  }, [uid, available, opportunity.id, send]);
  async function start(event: FormEvent) {
    event.preventDefault();
    if (!available || writing.current) {
      return;
    }
    writing.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await send(
        "/api/opportunity-actions/start",
        startResponse,
        JSON.stringify({
          opportunityId: opportunity.id,
          ...(projectId ? { projectId } : { projectTitle }),
          consent: true,
        }),
      );
      if (mounted.current) {
        setJourneyId(result.journey.id);
      }
    } catch (cause) {
      if (mounted.current) {
        setError(
          cause instanceof Error
            ? cause.message
            : "Your project could not be started. Try again.",
        );
      }
    } finally {
      writing.current = false;
      if (mounted.current) {
        setBusy(false);
      }
    }
  }
  return (
    <aside className={styles["panel"]} aria-label="Start this opportunity">
      <h2>A useful first version</h2>
      <p>
        {opportunity.starter.kind === "data-explorer"
          ? "Open a working explorer with source-backed data, then adapt it to the problem you want to solve."
          : "Open an editable workbook with the source requirements and a place to develop your own answers."}
      </p>
      {!available ? (
        <div role="status" className={styles["notice"]}>
          <strong>
            {verification.status === "expired"
              ? "This starting point has expired."
              : "We can’t confirm this starting point right now."}
          </strong>
          <p>
            {verification.reasons.join(" ") ||
              "The source needs another check before you begin."}
          </p>
          <Link href="/start" className={styles["subtleLink"]}>
            Find another opportunity
          </Link>
        </div>
      ) : (
        <>
          <ButtonLink
            href={`/api/action-starters/${opportunity.id}/starter`}
            variant="outline"
            download
          >
            Download the starter
          </ButtonLink>
          <p className={styles["help"]}>
            No account needed. Open the downloaded file in your browser.
          </p>
          {journeyId ? (
            <div role="status" className={styles["notice"]}>
              <h3>Your private starting point is ready.</h3>
              <p>
                Your project, sources and starter are saved together. Nothing
                has been published or submitted.
              </p>
              <ButtonLink
                href={`/app/actions?journey=${encodeURIComponent(journeyId)}`}
              >
                Continue your project
              </ButtonLink>
            </div>
          ) : uid ? (
            <form
              onSubmit={(event) => {
                void start(event);
              }}
            >
              <h3>Keep working in your project</h3>
              {matches.length > 0 && (
                <label
                  className={styles["field"]}
                  htmlFor="action-project-target"
                >
                  Where should this work live?
                  <NativeSelect
                    id="action-project-target"
                    value={projectId}
                    onChange={(event) => setProjectId(event.target.value)}
                    className="min-h-11 rounded-md border border-input bg-background px-3 py-2"
                  >
                    <option value="">A new private project</option>
                    {matches.map((match) => (
                      <option key={match.projectId} value={match.projectId}>
                        {match.projectTitle}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
              )}
              {projectId && (
                <p className={styles["help"]}>
                  {matches
                    .find((match) => match.projectId === projectId)
                    ?.reasons.join(" ")}{" "}
                  This is a relevance suggestion, not an eligibility decision.
                </p>
              )}
              {matchError && <p className={styles["help"]}>{matchError}</p>}
              {!projectId && (
                <label className={styles["field"]}>
                  Project title
                  <Input
                    value={projectTitle}
                    onChange={(event) => setProjectTitle(event.target.value)}
                    minLength={3}
                    maxLength={160}
                    required
                  />
                </label>
              )}
              <Checkbox
                className={styles["check"]}
                checked={consent}
                onCheckedChange={setConsent}
                required
                label="Save this starting point to my private project. I’ll decide what to share and which steps to take."
              />
              {error && (
                <p role="alert" className={styles["error"]}>
                  {error}
                </p>
              )}
              <Button
                type="submit"
                disabled={!consent || busy}
                status={busy ? "pending" : "idle"}
              >
                {busy
                  ? "Preparing your project…"
                  : error
                    ? "Try starting again"
                    : "Start my private project"}
              </Button>
            </form>
          ) : (
            <div className={styles["notice"]}>
              <h3>Make it your own.</h3>
              <p>
                Sign in to save the starter to a private project, keep your
                progress and record what happens next.
              </p>
              <ButtonLink
                href={`/join?redirect=${encodeURIComponent(`/start/${opportunity.id}`)}`}
              >
                Sign in to start a project
              </ButtonLink>
            </div>
          )}
        </>
      )}
      <p className={styles["help"]}>
        You stay in control. No applications, messages, purchases or publication
        happen automatically.
      </p>
    </aside>
  );
}
