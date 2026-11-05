"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import { ADMIN_PANEL_CLASS } from "../components/AdminAtoms";

import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/Textarea";
import { getIdToken } from "@/lib/http/getIdToken";

const claimSchema = z.object({
  id: z.string(),
  organizationSlug: z.string(),
  claimantEmail: z.string().nullable(),
  reason: z.string(),
  evidenceUrls: z.array(z.string()),
  status: z.literal("pending"),
  createdAt: z.string(),
});

const claimsResponseSchema = z.object({
  ok: z.literal(true),
  claims: z.array(claimSchema),
});

type Claim = z.infer<typeof claimSchema>;

function ClaimRow({
  claim,
  onReviewed,
}: {
  claim: Claim;
  onReviewed: () => void;
}) {
  const [reviewReason, setReviewReason] = useState("");
  const [pending, setPending] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "approve" | "reject") {
    const reason = reviewReason.trim();
    if (!reason) {
      setError("Record why this review decision is justified.");
      return;
    }
    setPending(decision);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error("Your admin session expired.");
      }
      const response = await fetch(
        `/api/admin/organization-claims/${encodeURIComponent(claim.id)}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({ decision, reason }),
        },
      );
      if (!response.ok) {
        throw new Error("The claim could not be reviewed.");
      }
      onReviewed();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The claim could not be reviewed.",
      );
    } finally {
      setPending(null);
    }
  }

  return (
    <li className="border-b border-border py-6 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="font-semibold text-foreground">
            {claim.organizationSlug}
          </h3>
          <p className="mt-1 text-xs text-foreground-tertiary">
            {claim.claimantEmail ?? "Verified account"} ·{" "}
            {claim.createdAt.slice(0, 10)}
          </p>
        </div>
        <span className="text-xs font-medium uppercase tracking-wide text-foreground-secondary">
          Pending
        </span>
      </div>
      <p className="mt-4 max-w-2xl text-sm leading-6 text-foreground-secondary">
        {claim.reason}
      </p>
      {claim.evidenceUrls.length > 0 ? (
        <ul className="mt-3 grid gap-1 text-sm">
          {claim.evidenceUrls.map((url) => (
            <li key={url}>
              <a
                className="underline underline-offset-4"
                href={url}
                target="_blank"
                rel="noreferrer"
              >
                {url} ↗
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      <Field.Root className="mt-5">
        <Field.Label>Review reason</Field.Label>
        <Textarea
          value={reviewReason}
          onChange={(event) => setReviewReason(event.target.value)}
          rows={3}
          maxLength={1_000}
          placeholder="Evidence checked and basis for this decision"
        />
      </Field.Root>
      {error ? (
        <p className="mt-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          type="button"
          status={pending === "approve" ? "pending" : undefined}
          disabled={pending !== null}
          onClick={() => void decide("approve")}
        >
          Approve as steward
        </Button>
        <Button
          type="button"
          variant="secondary"
          status={pending === "reject" ? "pending" : undefined}
          disabled={pending !== null}
          onClick={() => void decide("reject")}
        >
          Reject request
        </Button>
      </div>
    </li>
  );
}

export function OrganizationClaimsTab() {
  const [claims, setClaims] = useState<readonly Claim[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  const load = useCallback(async () => {
    setState("loading");
    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error("missing admin session");
      }
      const response = await fetch("/api/admin/organization-claims", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error("claim read failed");
      }
      const payload = claimsResponseSchema.parse(await response.json());
      setClaims(payload.claims);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (state === "loading") {
    return <Skeleton className="h-64 rounded-card border border-border" />;
  }
  if (state === "error") {
    return (
      <EmptyState
        variant="error"
        title="Could not load stewardship requests"
        description="No review decision was made."
        action={<Button onClick={() => void load()}>Retry</Button>}
      />
    );
  }

  return (
    <section
      className={ADMIN_PANEL_CLASS}
      aria-labelledby="stewardship-review-heading"
    >
      <h2
        id="stewardship-review-heading"
        className="text-lg font-semibold text-foreground"
      >
        Organization stewardship
      </h2>
      <p className="mt-2 text-sm leading-6 text-foreground-secondary">
        Approval creates a revocable steward grant. Rejection grants nothing.
        Every decision records the reviewing admin and reason.
      </p>
      {claims.length > 0 ? (
        <ul className="mt-4 border-t border-border">
          {claims.map((claim) => (
            <ClaimRow
              key={claim.id}
              claim={claim}
              onReviewed={() => void load()}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-6 text-sm text-foreground-secondary">
          No pending stewardship requests.
        </p>
      )}
    </section>
  );
}
