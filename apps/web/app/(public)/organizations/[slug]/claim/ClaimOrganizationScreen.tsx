"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import { EmailVerificationPrompt } from "@/components/auth/EmailVerificationPrompt";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Surface } from "@/components/ui/Surface";
import { Textarea } from "@/components/ui/Textarea";
import { getIdToken } from "@/lib/http/getIdToken";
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
  readonly message?: string;
  readonly error?: string;
}

interface Props {
  readonly organization: {
    readonly displayName: string;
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

async function readClaimResponse(
  response: Response,
): Promise<ClaimApiResponse> {
  try {
    return (await response.json()) as ClaimApiResponse;
  } catch {
    return {};
  }
}

export function ClaimOrganizationScreen({ organization }: Props) {
  const user = useAuthStore((store) => store.user);
  const initialized = useAuthStore((store) => store.initialized);
  const authLoading = useAuthStore((store) => store.loading);
  const initialize = useAuthStore((store) => store.initialize);

  if (initialized && !authLoading && user && !user.emailVerified) {
    return (
      <EmailVerificationPrompt
        email={user.email}
        onVerified={() => window.location.reload()}
      />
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
  const [feedback, setFeedback] = useState<string | null>(null);
  const recordHref = `/organizations/${encodeURIComponent(organization.slug)}`;
  const claimHref = `${recordHref}/claim`;
  const signInHref = `/signin?redirect=${encodeURIComponent(claimHref)}`;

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
        if (!response.ok) {
          setFeedback(
            payload.error ??
              "We couldn’t check your access. Reload the page to try again.",
          );
          setClaimState("error");
          return;
        }
        if (!payload.status) {
          setFeedback(
            "We couldn’t check your access. Reload the page to try again.",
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
          "We couldn’t check your access, and nothing changed. Reload the page to try again.",
        );
        setClaimState("error");
      }
    })();
    return () => controller.abort();
  }, [authLoading, getToken, initialized, organization.slug, userAvailable]);

  async function submitClaim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedReason = reason.trim();
    if (!normalizedReason) {
      setFeedback(
        "Explain how you are authorized to represent this Organization.",
      );
      return;
    }

    setClaimState("submitting");
    setFeedback(null);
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
            reason: normalizedReason,
            evidenceUrls: evidenceUrl.trim() ? [evidenceUrl.trim()] : [],
          }),
        },
      );
      const payload = await readClaimResponse(response);
      if (!response.ok) {
        setFeedback(
          payload.error ??
            "Your request didn’t send. Check your connection and send it again.",
        );
        setClaimState("error");
        return;
      }
      setFeedback(
        payload.message ??
          "Your request is pending review. Public stewardship now shows pending. No Organization access was granted.",
      );
      setClaimState("pending");
    } catch {
      setFeedback(
        "Your request didn’t send, and nothing changed. Check your connection and send it again.",
      );
      setClaimState("error");
    }
  }

  if (claimState === "loading") {
    return (
      <Surface aria-busy="true" className="p-6" role="status">
        <p className="text-sm text-foreground-secondary">
          Checking your current access…
        </p>
      </Surface>
    );
  }

  if (claimState === "signed-out") {
    return (
      <Surface className="p-6">
        <h2 className="text-lg font-semibold">Identify yourself first</h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-foreground-secondary">
          A private account identifies the person making this request. It does
          not create a public profile or grant Organization access.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <ButtonLink render={<Link href={signInHref} />}>Sign in</ButtonLink>
          <ButtonLink
            render={
              <Link
                href={`/signup?redirect=${encodeURIComponent(claimHref)}`}
              />
            }
            variant="secondary"
          >
            Create private account
          </ButtonLink>
        </div>
      </Surface>
    );
  }

  if (claimState === "pending") {
    return (
      <Surface className="border-success/35 p-6" role="status">
        <p className="eyebrow-strong text-success">Pending review</p>
        <h2 className="mt-3 text-xl font-semibold">
          We’re checking you’re with this organization.
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-foreground-secondary">
          {feedback ??
            "Buffalo Projects will verify your relationship to the Organization. No access was granted; the public record now shows stewardship as pending review."}
        </p>
        <ButtonLink
          render={<Link href={recordHref} />}
          variant="secondary"
          className="mt-5"
        >
          Return to the public record
        </ButtonLink>
      </Surface>
    );
  }

  if (claimState === "approved") {
    return (
      <Surface className="border-success/35 p-6" role="status">
        <p className="eyebrow-strong text-success">Request approved</p>
        <h2 className="mt-3 text-xl font-semibold">
          Your relationship was verified.
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-foreground-secondary">
          Approval records the review result. Your organization’s team appears
          only after an active, revocable role grant is in place.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <ButtonLink render={<Link href="/app/team" />}>
            Open your team
          </ButtonLink>
          <ButtonLink render={<Link href={recordHref} />} variant="secondary">
            View public record
          </ButtonLink>
        </div>
      </Surface>
    );
  }

  if (claimState === "rejected") {
    return (
      <Surface className="p-6" role="status">
        <p className="eyebrow-strong">Request not approved</p>
        <h2 className="mt-3 text-xl font-semibold">
          Stewardship was not granted.
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-foreground-secondary">
          The request is closed. It did not create Organization access or change
          the public record. Source-backed facts and corrections remain
          independent from stewardship.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <ButtonLink render={<Link href={recordHref} />} variant="secondary">
            View public record
          </ButtonLink>
          <ButtonLink
            render={<Link href={`${recordHref}/corrections`} />}
            variant="ghost"
          >
            Correct a public fact
          </ButtonLink>
        </div>
      </Surface>
    );
  }

  if (claimState === "withdrawn" || claimState === "unavailable") {
    const withdrawn = claimState === "withdrawn";
    return (
      <Surface className="p-6" role="status">
        <p className="eyebrow-strong">
          {withdrawn ? "Request withdrawn" : "Stewardship unavailable"}
        </p>
        <h2 className="mt-3 text-xl font-semibold">
          {withdrawn
            ? "This request is closed."
            : "This record is not accepting another request."}
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-foreground-secondary">
          No access was granted. The public Organization record remains
          readable, and independently sourced facts keep their own authority.
        </p>
        <ButtonLink
          render={<Link href={recordHref} />}
          variant="secondary"
          className="mt-5"
        >
          Return to the public record
        </ButtonLink>
      </Surface>
    );
  }

  if (claimState === "error") {
    return (
      <Surface className="p-6" role="alert">
        <p className="eyebrow-strong">Status unavailable</p>
        <h2 className="mt-3 text-xl font-semibold">
          We could not check this request.
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-foreground-secondary">
          {feedback ?? "Nothing was changed. Try again."}
        </p>
        <Button
          className="mt-5"
          type="button"
          variant="secondary"
          onClick={() => window.location.reload()}
        >
          Try again
        </Button>
      </Surface>
    );
  }

  return (
    <form onSubmit={(event) => void submitClaim(event)}>
      <Surface className="p-6 sm:p-8">
        <div className="max-w-2xl">
          <p className="text-sm leading-6 text-foreground-secondary">
            Approved access lets you edit the organization’s description and
            links. Job applications and event registration stay with their
            original publishers.
          </p>
        </div>

        <div className="mt-7 grid gap-6">
          <Field.Root>
            <Field.Label>Your connection to the organization</Field.Label>
            <Textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={5}
              maxLength={2000}
              placeholder={`Your role at ${organization.displayName} and what you maintain`}
              required
            />
            <Field.Description>
              Name your role and the Organization information you are
              responsible for.
            </Field.Description>
          </Field.Root>

          <Field.Root>
            <Field.Label>Authoritative page (optional)</Field.Label>
            <Input
              type="url"
              inputMode="url"
              value={evidenceUrl}
              onChange={(event) => setEvidenceUrl(event.target.value)}
              placeholder="https://organization.org/team"
            />
            <Field.Description>
              A staff, team, contact, or official Organization page can speed
              review.
            </Field.Description>
          </Field.Root>
        </div>

        {feedback ? (
          <p className="mt-5 text-sm text-destructive" role="alert">
            {feedback}
          </p>
        ) : null}

        <div className="mt-7 flex flex-wrap gap-2">
          <Button
            type="submit"
            status={claimState === "submitting" ? "pending" : undefined}
          >
            Ask to keep this page
          </Button>
          <ButtonLink render={<Link href={recordHref} />} variant="secondary">
            Cancel
          </ButtonLink>
        </div>
      </Surface>
    </form>
  );
}
