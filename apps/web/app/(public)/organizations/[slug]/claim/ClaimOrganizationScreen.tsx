"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import styles from "../../OrganizationForms.module.css";

import { EmailVerificationPrompt } from "@/components/auth/EmailVerificationPrompt";
import { Link } from "@/components/common/Link";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { doorIntent } from "@/emailDoor/contracts";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { organizationPath } from "@/lib/pagePaths";
import type { organizationClaimDoor } from "@/organizations/claimDoor";
import { getIdToken } from "@/services/http/getIdToken";
import { useAuthStore } from "@/stores/authStore";

type ClaimState =
  | "loading"
  | "signed-out"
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
  "loading" | "signed-out" | "submitting" | "error"
>;

interface ClaimApiResponse {
  readonly ok?: boolean;
  readonly status?: ClaimStatus;
  readonly workEmail?: boolean;
  readonly message?: string;
  readonly error?: string;
}

interface Props {
  readonly organization: {
    readonly id: string;
    readonly displayName: string;
    /** Where a work email takes the page at once; null when a person reviews. */
    readonly domain: string | null;
    readonly revision: number;
    readonly slug: string;
  };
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

export function ClaimOrganizationScreen({ organization }: Props) {
  const user = useAuthStore((store) => store.user);
  const initialized = useAuthStore((store) => store.initialized);
  const authLoading = useAuthStore((store) => store.loading);
  const initialize = useAuthStore((store) => store.initialize);

  if (initialized && !authLoading && user && !user.emailVerified) {
    return (
      <>
        <Head
          title={`Manage ${organization.displayName}’s page`}
          lede="Confirm your email first. Then you can say how you’re connected."
        />
        <section className={styles["plate"]}>
          <EmailVerificationPrompt
            email={user.email}
            onVerified={() => window.location.reload()}
          />
        </section>
      </>
    );
  }

  return (
    <ClaimOrganizationFlow
      organization={organization}
      authLoading={authLoading}
      getToken={getIdToken}
      initialize={initialize}
      initialized={initialized}
      userAvailable={Boolean(user)}
    />
  );
}

export function ClaimOrganizationFlow({
  organization,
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
  const [workEmail, setWorkEmail] = useState(false);
  const name = organization.displayName;
  const recordHref = organizationPath(organization.slug);
  const manageTitle = `Manage ${name}’s page`;

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    if (!initialized || authLoading) {
      return;
    }
    if (!userAvailable) {
      setClaimState("signed-out");
      return;
    }

    const controller = new AbortController();
    setClaimState("loading");
    void (async () => {
      try {
        const token = await getToken();
        if (!token) {
          setClaimState("signed-out");
          return;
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
        setWorkEmail(payload.workEmail === true);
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
  }, [authLoading, getToken, initialized, organization.slug, userAvailable]);

  const [withdrawing, setWithdrawing] = useState(false);

  /** Take the request back: it is deleted, and the page is open to ask again. */
  async function withdrawClaim() {
    setWithdrawing(true);
    setFeedback(null);
    try {
      const token = await getToken();
      if (!token) {
        setClaimState("signed-out");
        return;
      }
      const response = await fetch(
        `/api/organizations/${encodeURIComponent(organization.slug)}/claim`,
        { method: "DELETE", headers: { Authorization: `Bearer ${token}` } },
      );
      if (response.ok || response.status === 404) {
        setSentNow(false);
        setClaimState("withdrawn");
        return;
      }
      setFeedback(
        response.status === 409
          ? "Your request was already answered. Reload the page to see the answer."
          : "We couldn’t withdraw it. Nothing changed. Try again.",
      );
    } catch {
      setFeedback("We couldn’t withdraw it. Nothing changed. Try again.");
    } finally {
      setWithdrawing(false);
    }
  }

  function submitClaim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = claimProblems(reason, evidenceUrl);
    setProblems(found);
    setFeedback(null);
    if (found.reason || found.evidenceUrl) {
      return;
    }
    void sendClaim(reason.trim());
  }

  async function sendClaim(why: string) {
    setFeedback(null);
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
            reason: why,
            evidenceUrls: evidenceUrl.trim() ? [evidenceUrl.trim()] : [],
          }),
        },
      );
      const payload = await readClaimResponse(response);
      if (!response.ok) {
        // A failed send keeps the form and what was typed.
        setFeedback(
          response.status === 409
            ? "This page changed or already has a request. Reload the page and try again."
            : response.status === 429
              ? "Too many requests just now. Wait a few minutes and send it again."
              : "Your request didn’t send. Check your connection and send it again.",
        );
        setClaimState("available");
        return;
      }
      setSentNow(true);
      setClaimState(payload.status ?? "pending");
    } catch {
      setFeedback(
        "Your request didn’t send. Check your connection and send it again.",
      );
      setClaimState("available");
    }
  }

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
          lede={
            organization.domain
              ? `An @${organization.domain} email takes the page over as soon as you open the link.`
              : "Use your work email. A person checks it, usually within a day."
          }
        />
        <section className={styles["plate"]}>
          <div className={styles["section"]}>
            <h2>Your work email</h2>
            <p>
              We’ll send you a link that finishes this.
              {organization.domain
                ? " Any other address goes to a person here, usually answered within a day."
                : " Nothing changes on the page until we confirm you."}
            </p>
          </div>
          <EmailDoorField
            startOpen
            intent={doorIntent<ReturnType<typeof organizationClaimDoor>>(
              "organizationClaim",
              { organizationId: organization.id },
            )}
            returnTo={recordHref}
          />
        </section>
      </>
    );
  }

  if (claimState === "pending") {
    return (
      <>
        <Head
          title={sentNow ? "Request sent" : "Your request is waiting"}
          lede={`We’re checking that you’re with ${name}.`}
        />
        <section className={styles["plate"]} role="status">
          <div className={styles["section"]}>
            <p className={styles["state"]}>Waiting for review</p>
            <h2>What happens next</h2>
            <p>
              Nothing changes on the page until we approve it. Then the three
              things under “Once we confirm you” are yours to do, right on the
              page.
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
            <Button
              type="button"
              variant="secondary"
              status={withdrawing ? "pending" : undefined}
              onClick={() => void withdrawClaim()}
            >
              Withdraw request
            </Button>
          </div>
        </section>
      </>
    );
  }

  if (claimState === "approved") {
    return (
      <>
        <Head title="You’re approved" lede={`You can manage ${name}’s page.`} />
        <section className={styles["plate"]} role="status">
          <div className={styles["section"]}>
            <h2>Your team</h2>
            <p>
              Post roles and events and change the page right on it. Only your
              team sees the controls.
            </p>
          </div>
          <div className={styles["actions"]}>
            <ButtonLink
              render={
                <Link
                  href={`/employers?employer=${encodeURIComponent(name)}`}
                />
              }
            >
              Post a job
            </ButtonLink>
            <ButtonLink variant="secondary" render={<Link href={recordHref} />}>
              Open {name}’s page
            </ButtonLink>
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
          lede="We looked at your request and couldn’t confirm it."
        />
        <section className={styles["plate"]} role="status">
          <div className={styles["section"]}>
            <h2>The request is closed.</h2>
            <p>
              The page didn’t change. You can still tell us when something on it
              is wrong.
            </p>
          </div>
          <div className={styles["actions"]}>
            <Link
              className={styles["textLink"]}
              href={`${recordHref}/corrections`}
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
          title={withdrawn ? "Request withdrawn" : manageTitle}
          lede={
            withdrawn
              ? "We deleted your request and what you wrote in it."
              : "This page can’t take a request right now."
          }
        />
        <section className={styles["plate"]} role="status">
          <div className={styles["section"]}>
            <h2>
              {withdrawn
                ? "Nothing changed on the page."
                : "This page isn’t taking requests."}
            </h2>
            <p>
              {withdrawn
                ? "You can ask again whenever you like."
                : "Nothing changed on the page."}
            </p>
          </div>
          <div className={styles["actions"]}>
            {withdrawn ? (
              <Button type="button" onClick={() => setClaimState("available")}>
                Ask again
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
        <Head
          title={manageTitle}
          lede="Unable to check this request on our side."
        />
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

  // The account's own verified address already proves it: one tap, no form.
  if (workEmail) {
    return (
      <>
        <Head
          title={manageTitle}
          lede={`Your email is on ${name}’s own domain, so you don’t need a review.`}
        />
        <section className={styles["plate"]}>
          <div className={styles["section"]}>
            <h2>Take over the page</h2>
            <p>
              You can post roles and events, fix what listings get wrong, and
              add the rest of your team.
            </p>
          </div>
          {feedback ? (
            <div className={styles["alert"]} role="alert">
              {feedback}
            </div>
          ) : null}
          <div className={styles["actions"]}>
            <Button
              type="button"
              status={claimState === "submitting" ? "pending" : undefined}
              onClick={() =>
                void sendClaim(`Verified work email on ${name}’s own domain.`)
              }
            >
              Take over this page
            </Button>
            <Link className={styles["textLink"]} href={recordHref}>
              Cancel
            </Link>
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
      <form noValidate className={styles["plate"]} onSubmit={submitClaim}>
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
          <p className={styles["promise"]}>Sending doesn’t change the page.</p>
          <Link className={styles["textLink"]} href={recordHref}>
            Cancel
          </Link>
          <Button
            type="submit"
            status={claimState === "submitting" ? "pending" : undefined}
          >
            Send request
          </Button>
        </div>
      </form>
    </>
  );
}
