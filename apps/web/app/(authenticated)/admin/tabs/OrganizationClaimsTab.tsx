"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import {
  AdminSection,
  AdminStatus,
  relativeTime,
} from "../components/AdminAtoms";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Mark } from "@/components/ui/Mark";
import { StatusWord } from "@/components/ui/StatusWord";
import { Textarea } from "@/components/ui/Textarea";
import { organizationPath } from "@/lib/pagePaths";
import { getIdToken } from "@/services/http/getIdToken";

const claimSchema = z.object({
  id: z.string(),
  organizationSlug: z.string(),
  claimantEmail: z.string().nullable(),
  reason: z.string(),
  evidenceUrls: z.array(z.string()),
  status: z.literal("pending"),
  createdAt: z.string(),
  postings: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      pay: z.string().nullable(),
      location: z.string().nullable(),
      description: z.string(),
    }),
  ),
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
    <li className="border-b border-line py-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <Mark name={claim.organizationSlug.replace(/-/gu, " ")} />
          <div className="min-w-0">
            <h3 className="font-medium text-ink">
              <a
                href={organizationPath(claim.organizationSlug)}
                target="_blank"
                rel="noreferrer"
                className="underline-offset-4 hover:underline"
              >
                {claim.organizationSlug}
              </a>
            </h3>
            <p className="text-meta text-ink-3">
              {claim.claimantEmail ?? "Verified account"}
            </p>
          </div>
        </div>
        <StatusWord status="queued">
          Asked {relativeTime(claim.createdAt)}
        </StatusWord>
      </div>
      <p className="mt-2 max-w-(--page-measure) text-body leading-body text-ink-2">
        {claim.reason}
      </p>
      {claim.evidenceUrls.length > 0 ? (
        <ul className="mt-3 grid gap-1 text-body">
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
      {claim.postings.length > 0 ? (
        <div className="mt-3 max-w-(--page-measure) text-body">
          <p className="font-medium text-ink">
            {claim.postings.length === 1
              ? "Approving posts this job"
              : "Approving posts these jobs"}
          </p>
          {claim.postings.map((posting) => (
            <details key={posting.id} className="mt-2">
              <summary>
                {[
                  posting.title,
                  posting.pay ?? "No pay stated",
                  posting.location,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </summary>
              <p className="mt-2 whitespace-pre-line text-ink-2">
                {posting.description}
              </p>
            </details>
          ))}
        </div>
      ) : null}
      <Field.Root className="mt-3 max-w-(--page-measure)">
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
        <p className="mt-3 text-body text-error-ink" role="alert">
          {error}
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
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
    return (
      <AdminStatus kind="loading">Loading stewardship requests…</AdminStatus>
    );
  }
  if (state === "error") {
    return (
      <AdminStatus kind="error" onRetry={() => void load()}>
        Could not load stewardship requests. No review decision was made.
      </AdminStatus>
    );
  }
  if (claims.length === 0) {
    return (
      <AdminStatus kind="empty">No pending stewardship requests.</AdminStatus>
    );
  }

  return (
    <AdminSection
      id="stewardship-review-heading"
      title="Pending"
      count={claims.length}
    >
      <ul className="border-t border-line">
        {claims.map((claim) => (
          <ClaimRow
            key={claim.id}
            claim={claim}
            onReviewed={() => void load()}
          />
        ))}
      </ul>
    </AdminSection>
  );
}
