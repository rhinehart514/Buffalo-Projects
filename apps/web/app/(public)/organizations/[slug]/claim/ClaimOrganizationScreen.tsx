"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import styles from "../../OrganizationForms.module.css";

import { EmailVerificationPrompt } from "@/components/auth/EmailVerificationPrompt";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { getIdToken } from "@/lib/http/getIdToken";
import { cn } from "@/lib/utils";
import { BetaScreen } from "@/profile/BetaScreen";
import { useAuthStore } from "@/stores/authStore";
import { betaAdmissionResponseSchema } from "@/waitlist/contracts";

type ClaimState =
  | "loading"
  | "signed-out"
  | "beta"
  | "available"
  | "pending"
  | "approved"
  | "rejected"
  | "withdrawn"
  | "unavailable"
  | "submitting"
  | "error";

type ClaimStatus = Exclude<
  ClaimState,
  "loading" | "signed-out" | "beta" | "submitting" | "error"
>;

interface ClaimApiResponse {
  readonly ok?: boolean;
  readonly status?: ClaimStatus;
  readonly message?: string;
  readonly error?: string;
}

interface Props {
  readonly organization: {
    readonly displayName: string;
    readonly revision: number;
    readonly slug: string;
  };
  /** PROFILES_BETA_OPEN; otherwise only people let into the beta can claim. */
  readonly betaOpen: boolean;
  /** What the page looks like to visitors, under the form. */
  readonly preview?: ReactNode;
}

interface ClaimOrganizationFlowProps extends Props {
  readonly authLoading: boolean;
  readonly getToken: () => Promise<string | null>;
  readonly initialize: () => void | Promise<void>;
  readonly initialized: boolean;
  readonly userAvailable: boolean;
}

interface ClaimProblems {
  readonly reason: string | null;
  readonly evidenceUrl: string | null;
}

const NO_PROBLEMS: ClaimProblems = { reason: null, evidenceUrl: null };

/** What is missing or wrong, said in plain words under each field. */
export function claimProblems(
  reason: string,
  evidenceUrl: string,
): ClaimProblems {
  const link = evidenceUrl.trim();
  return {
    reason: reason.trim()
      ? null
      : "Say how you’re connected, so we can check it.",
    evidenceUrl:
      link && !isWebPage(link)
        ? "That isn’t a full web address. Copy it from your browser, starting with https://."
        : null,
  };
}

/** A full http(s) address with no sign-in details in it. */
function isWebPage(link: string): boolean {
  try {
    const url = new URL(link);
    return (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

async function readClaimResponse(
  response: Response,
): Promise<ClaimApiResponse> {
  try {
    return (await response.json()) as ClaimApiResponse;
  } catch {
    return {};
  }
}

function Head({
  title,
  lede,
}: {
  readonly title: string;
  readonly lede: ReactNode;
}) {
  return (
    <header className={styles["head"]}>
      <h1 className={styles["title"]}>{title}</h1>
      <p className={styles["lede"]}>{lede}</p>
    </header>
  );
}

export function ClaimOrganizationScreen({
  organization,
  betaOpen,
  preview,
}: Props) {
  const user = useAuthStore((store) => store.user);
  const initialized = useAuthStore((store) => store.initialized);
  const authLoading = useAuthStore((store) => store.loading);
  const initialize = useAuthStore((store) => store.initialize);

  if (initialized && !authLoading && user && !user.emailVerified) {
    return (
      <Frame organization={organization} preview={preview}>
        <Head
          title="Claim this page"
          lede="Confirm your email first. Then you can say how you’re connected."
        />
        <section className={styles["plate"]}>
          <EmailVerificationPrompt
            email={user.email}
            onVerified={() => window.location.reload()}
          />
        </section>
      </Frame>
    );
  }

  return (
    <ClaimOrganizationFlow
      organization={organization}
      betaOpen={betaOpen}
      preview={preview}
      authLoading={authLoading}
      getToken={getIdToken}
      initialize={initialize}
      initialized={initialized}
      userAvailable={Boolean(user)}
    />
  );
}

/** The page around the claim: the way back, the claim, and the page as visitors see it. */
function Frame({
  organization,
  preview,
  children,
}: Pick<Props, "organization" | "preview"> & { readonly children: ReactNode }) {
  return (
    <article className={cn(styles["page"], "bp-system")}>
      <div className={styles["shell"]}>
        <Link
          className={styles["back"]}
          href={`/organizations/${encodeURIComponent(organization.slug)}`}
        >
          <span aria-hidden="true">←</span> {organization.displayName}
        </Link>
        {children}
        {preview}
      </div>
    </article>
  );
}

export function ClaimOrganizationFlow({
  organization,
  betaOpen,
  preview,
  authLoading,
  getToken,
  initialize,
  initialized,
  userAvailable,
}: ClaimOrganizationFlowProps) {
  const [claimState, setClaimState] = useState<ClaimState>("loading");
  const [reason, setReason] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [problems, setProblems] = useState<ClaimProblems>(NO_PROBLEMS);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [sentNow, setSentNow] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const name = organization.displayName;
  const recordHref = `/organizations/${encodeURIComponent(organization.slug)}`;
  const claimHref = `${recordHref}/claim`;
  const manageTitle = "Claim this page";

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    if (!initialized || authLoading) {
      return;
    }
    if (!userAvailable) {
      setClaimState(betaOpen ? "signed-out" : "beta");
      return;
    }

    const controller = new AbortController();
    setClaimState("loading");
    void (async () => {
      try {
        const token = await getToken();
        if (!token) {
          setClaimState(betaOpen ? "signed-out" : "beta");
          return;
        }
        // A claim leads into the Organization's Team, which is in beta: the
        // same admission /app checks (env lists, admins, the waitlist).
        if (!betaOpen) {
          const admission = await fetch("/api/account/beta", {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
            signal: controller.signal,
          });
          const parsed = betaAdmissionResponseSchema.safeParse(
            admission.ok ? await admission.json() : null,
          );
          if (!parsed.success) {
            setFeedback(
              "We couldn’t check your access. Nothing changed. Reload the page to try again.",
            );
            setClaimState("error");
            return;
          }
          if (!parsed.data.admitted) {
            setClaimState("beta");
            return;
          }
        }
        const response = await fetch(
          `/api/organizations/${encodeURIComponent(organization.slug)}/claim`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          },
        );
        const payload = await readClaimResponse(response);
        if (!response.ok || !payload.status) {
          setFeedback(
            "We couldn’t check your access. Nothing changed. Reload the page to try again.",
          );
          setClaimState("error");
          return;
        }
        setClaimState(payload.status);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }
        setFeedback(
          "We couldn’t check your access. Nothing changed. Reload the page to try again.",
        );
        setClaimState("error");
      }
    })();
    return () => controller.abort();
  }, [
    authLoading,
    betaOpen,
    getToken,
    initialized,
    organization.slug,
    userAvailable,
  ]);

  async function withdrawClaim() {
    setFeedback(null);
    setWithdrawing(true);
    try {
      const token = await getToken();
      if (!token) {
        setClaimState(betaOpen ? "signed-out" : "beta");
        return;
      }
      const response = await fetch(
        `/api/organizations/${encodeURIComponent(organization.slug)}/claim`,
        { method: "DELETE", headers: { Authorization: `Bearer ${token}` } },
      );
      const payload = await readClaimResponse(response);
      if (!response.ok || !payload.status) {
        setFeedback(
          response.status === 409
            ? "Your claim was already decided. Reload the page to see the answer."
            : "Your claim wasn’t withdrawn. Check your connection and try again.",
        );
        return;
      }
      setSentNow(false);
      setClaimState(payload.status);
    } catch {
      setFeedback(
        "Your claim wasn’t withdrawn. Check your connection and try again.",
      );
    } finally {
      setWithdrawing(false);
    }
  }

  async function submitClaim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = claimProblems(reason, evidenceUrl);
    setProblems(found);
    setFeedback(null);
    if (found.reason || found.evidenceUrl) {
      return;
    }

    setClaimState("submitting");
    try {
      const token = await getToken();
      if (!token) {
        setClaimState("signed-out");
        return;
      }
      const response = await fetch(
        `/api/organizations/${encodeURIComponent(organization.slug)}/claim`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            schemaVersion: 1,
            expectedRevision: organization.revision,
            reason: reason.trim(),
            evidenceUrls: evidenceUrl.trim() ? [evidenceUrl.trim()] : [],
          }),
        },
      );
      const payload = await readClaimResponse(response);
      if (!response.ok) {
        // A failed send keeps the form and what was typed.
        setFeedback(
          response.status === 409
            ? "This page changed or was already claimed. Reload the page and try again."
            : response.status === 429
              ? "Too many requests just now. Wait a few minutes and send it again."
              : "Your claim didn’t send. Check your connection and send it again.",
        );
        setClaimState("available");
        return;
      }
      setSentNow(true);
      setClaimState(payload.status ?? "pending");
    } catch {
      setFeedback(
        "Your claim didn’t send. Check your connection and send it again.",
      );
      setClaimState("available");
    }
  }

  if (claimState === "beta") {
    return <BetaScreen signedIn={userAvailable} destination={claimHref} />;
  }

  return (
    <Frame organization={organization} preview={preview}>
      {body()}
    </Frame>
  );

  function body(): ReactNode {
    if (claimState === "loading") {
      return (
        <>
          <Head title={manageTitle} lede="Checking your account…" />
          <section className={styles["plate"]} aria-busy="true" role="status">
            <p>Checking whether you already asked…</p>
          </section>
        </>
      );
    }

    if (claimState === "signed-out") {
      return (
        <>
          <Head
            title={manageTitle}
            lede={`Sign in with your email first. Then you’ll say how you’re connected to ${name}.`}
          />
          <section className={styles["plate"]}>
            <div className={styles["section"]}>
              <h2>Start with your email</h2>
              <p>
                We’ll send you a link that brings you back to this page. It
                doesn’t make a public profile or give you access to this
                organization’s page.
              </p>
            </div>
            <EmailDoorField
              returnTo={claimHref}
              actionLabel="Continue with email"
            />
          </section>
        </>
      );
    }

    if (claimState === "pending") {
      return (
        <>
          <Head
            title={sentNow ? "Claim sent" : "Your claim is being checked"}
            lede={`We’re checking that you’re with ${name}, usually within a day.`}
          />
          <section className={styles["plate"]} role="status">
            <div className={styles["section"]}>
              <p className={styles["state"]}>Waiting for review</p>
              <h2>What happens next</h2>
              <p>
                Nothing changes on the page until we confirm you. Then the three
                things under “Once we confirm you” are yours to do, from your
                team.
              </p>
            </div>
            {feedback ? (
              <div className={styles["alert"]} role="alert">
                {feedback}
              </div>
            ) : null}
            <div className={styles["actions"]}>
              <ButtonLink render={<Link href={recordHref} />}>
                Back to {name}
              </ButtonLink>
              <ConfirmButton
                label="Withdraw claim"
                confirm="Withdraw it"
                keep="Keep it"
                size="regular"
                busy={withdrawing}
                onConfirm={() => void withdrawClaim()}
              />
            </div>
          </section>
        </>
      );
    }

    if (claimState === "approved") {
      return (
        <>
          <Head
            title="This page is yours"
            lede={`You keep ${name}’s page now.`}
          />
          <section className={styles["plate"]} role="status">
            <div className={styles["section"]}>
              <h2>Your team</h2>
              <p>
                Post roles and events and change the page from your team. If it
                isn’t there yet, it opens once your access is switched on.
              </p>
            </div>
            <div className={styles["actions"]}>
              <ButtonLink render={<Link href="/app/team" />}>
                Open your team
              </ButtonLink>
              <Link className={styles["textLink"]} href={recordHref}>
                View the page
              </Link>
            </div>
          </section>
        </>
      );
    }

    if (claimState === "rejected") {
      return (
        <>
          <Head
            title={manageTitle}
            lede="We looked at your claim and couldn’t confirm it."
          />
          <section className={styles["plate"]} role="status">
            <div className={styles["section"]}>
              <h2>The claim is closed.</h2>
              <p>
                The page didn’t change. You can still tell us when something on
                it is wrong.
              </p>
            </div>
            <div className={styles["actions"]}>
              <Link
                className={styles["textLink"]}
                href={`${recordHref}#corrections`}
              >
                Correct a public fact
              </Link>
              <Link className={styles["textLink"]} href={recordHref}>
                Back to {name}
              </Link>
            </div>
          </section>
        </>
      );
    }

    if (claimState === "withdrawn" || claimState === "unavailable") {
      const withdrawn = claimState === "withdrawn";
      return (
        <>
          <Head
            title={manageTitle}
            lede={
              withdrawn
                ? "You withdrew your claim."
                : "This page can’t be claimed right now."
            }
          />
          <section className={styles["plate"]} role="status">
            <div className={styles["section"]}>
              <h2>
                {withdrawn
                  ? "Nothing changed on the page."
                  : "Someone already keeps it."}
              </h2>
              <p>
                {withdrawn
                  ? "You can claim it again whenever you’re ready."
                  : "Ask whoever keeps it to add you to its team."}
              </p>
            </div>
            <div className={styles["actions"]}>
              {withdrawn ? (
                <Button type="button" onClick={() => window.location.reload()}>
                  Claim it again
                </Button>
              ) : null}
              <Link className={styles["textLink"]} href={recordHref}>
                Back to {name}
              </Link>
            </div>
          </section>
        </>
      );
    }

    if (claimState === "error") {
      return (
        <>
          <Head title={manageTitle} lede="Something went wrong on our side." />
          <section className={styles["plate"]} role="alert">
            <div className={styles["section"]}>
              <h2>We could not check this request.</h2>
              <p>{feedback ?? "Nothing changed. Try again."}</p>
            </div>
            <div className={styles["actions"]}>
              <Button type="button" onClick={() => window.location.reload()}>
                Try again
              </Button>
            </div>
          </section>
        </>
      );
    }

    return (
      <>
        <Head
          title={manageTitle}
          lede="Tell us how you’re connected. Once we confirm it, you and your team can post roles and events and fix what listings get wrong."
        />
        <form
          noValidate
          className={styles["plate"]}
          onSubmit={(event) => void submitClaim(event)}
        >
          <div className={styles["fields"]}>
            <Field.Root className={styles["field"]}>
              <Field.Label className={styles["label"]}>
                How you’re connected
              </Field.Label>
              <Textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={4}
                maxLength={2000}
                placeholder={`Your role at ${name} and what you look after`}
                aria-invalid={problems.reason ? true : undefined}
                aria-describedby={
                  problems.reason ? "claim-reason-problem" : undefined
                }
              />
              {problems.reason ? (
                <p id="claim-reason-problem" className={styles["problem"]}>
                  {problems.reason}
                </p>
              ) : null}
            </Field.Root>

            <Field.Root className={styles["field"]}>
              <Field.Label className={styles["label"]}>
                A page that shows it{" "}
                <span className={styles["optional"]}>(optional)</span>
              </Field.Label>
              <Input
                type="url"
                inputMode="url"
                value={evidenceUrl}
                onChange={(event) => setEvidenceUrl(event.target.value)}
                placeholder="https://organization.org/staff"
                aria-invalid={problems.evidenceUrl ? true : undefined}
                aria-describedby={
                  problems.evidenceUrl
                    ? "claim-evidence-problem"
                    : "claim-evidence-hint"
                }
              />
              {problems.evidenceUrl ? (
                <p id="claim-evidence-problem" className={styles["problem"]}>
                  {problems.evidenceUrl}
                </p>
              ) : (
                <p id="claim-evidence-hint" className={styles["hint"]}>
                  A staff or contact page with your name helps us check.
                </p>
              )}
            </Field.Root>
          </div>

          {feedback ? (
            <div className={styles["alert"]} role="alert">
              {feedback}
            </div>
          ) : null}

          <div className={styles["foot"]}>
            <p className={styles["promise"]}>
              Sending doesn’t change the page.
            </p>
            <Link className={styles["textLink"]} href={recordHref}>
              Cancel
            </Link>
            <Button
              type="submit"
              status={claimState === "submitting" ? "pending" : undefined}
            >
              Send claim
            </Button>
          </div>
        </form>
      </>
    );
  }
}
