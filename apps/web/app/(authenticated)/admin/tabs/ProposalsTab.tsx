"use client";

import { Check, Inbox, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { ADMIN_PANEL_CLASS, formatTimestamp } from "../components/AdminAtoms";

import { Button, Chip } from "@/components/ui-next";
import { getIdToken } from "@/lib/getIdToken";
import { logger } from "@/utils/logger";

interface AdminProposal {
  id: string;
  kind: "status-update" | "new-listing";
  status: "pending" | "confirmed" | "rejected";
  opportunityId: string;
  opportunityName: string;
  sourceUrl: string;
  evidenceQuote: string;
  summary: string;
  proposedStatus?: string;
  source: "change-detect" | "agent-discovery";
  createdAt: string;
}

/**
 * The supply review queue. Each row is a machine-PROPOSED change to the
 * opportunity corpus — a status flip caught by change-detection, or a gated new
 * national-tail listing from agent discovery. The verbatim `evidenceQuote` is
 * the load-bearing artifact: a human reads the quote pulled straight from the
 * source page, then confirms or rejects with one click. Nothing here was applied
 * automatically; confirming is what mutates the served supply.
 */
export function ProposalsTab() {
  const [proposals, setProposals] = useState<AdminProposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Set<string>>(new Set());

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          setError("Not authenticated");
          return;
        }
        const res = await fetch(
          "/api/admin/opportunity-proposals?status=pending",
          { headers: { Authorization: `Bearer ${idToken}` } },
        );
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = (await res.json()) as {
          ok: boolean;
          data?: { proposals: AdminProposal[] };
        };
        setProposals(json.data?.proposals ?? []);
      } catch (err) {
        logger.error("Failed to load admin/opportunity-proposals:", err);
        setError("Failed to load proposals");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const decide = async (
    proposal: AdminProposal,
    decision: "confirm" | "reject",
  ) => {
    setPending((prev) => new Set(prev).add(proposal.id));
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        throw new Error("Not authenticated");
      }
      const res = await fetch("/api/admin/opportunity-proposals", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ id: proposal.id, decision }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      // Drop the row from the pending list once disposed.
      setProposals((prev) => prev.filter((p) => p.id !== proposal.id));
      toast.success(
        decision === "confirm" ? "Applied to the corpus" : "Proposal rejected",
      );
    } catch (err) {
      logger.error("Failed to decide proposal:", err);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setPending((prev) => {
        const next = new Set(prev);
        next.delete(proposal.id);
        return next;
      });
    }
  };

  return (
    <section className={ADMIN_PANEL_CLASS}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-foreground">
          Opportunity proposals
        </h2>
        <p className="text-xs text-foreground-secondary">
          Machine-proposed, human-confirmed. Read the quote, then confirm or
          reject.
        </p>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-foreground-secondary">
          Loading...
        </p>
      ) : error ? (
        <p className="py-10 text-center text-sm text-destructive">{error}</p>
      ) : proposals.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
          <Inbox
            size={32}
            strokeWidth={1.5}
            className="text-foreground-secondary"
            aria-hidden
          />
          <p className="text-sm text-foreground-secondary">
            Nothing waiting. The queue is clear.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border/60">
          {proposals.map((p) => {
            const isPending = pending.has(p.id);
            return (
              <li key={p.id} className="flex flex-col gap-3 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-foreground">
                    {p.opportunityName}
                  </span>
                  <Chip variant="default" size="sm" animated={false}>
                    {p.kind === "new-listing" ? "New listing" : "Status change"}
                  </Chip>
                  <Chip variant="default" size="sm" animated={false}>
                    {p.source === "agent-discovery"
                      ? "Agent discovery"
                      : "Change-detect"}
                  </Chip>
                </div>

                <p className="text-sm text-foreground-secondary">{p.summary}</p>

                {/* The verbatim evidence — the thing a human actually verifies. */}
                <blockquote className="border-l-2 border-border pl-3 text-sm italic text-foreground-secondary">
                  &ldquo;{p.evidenceQuote}&rdquo;
                </blockquote>

                <a
                  href={p.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="truncate text-xs text-foreground-secondary underline-offset-2 hover:underline"
                >
                  {p.sourceUrl}
                </a>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-foreground-secondary">
                    {formatTimestamp(p.createdAt)}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={isPending}
                      onClick={() => void decide(p, "reject")}
                    >
                      <X size={14} strokeWidth={2} className="mr-1" />
                      Reject
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={isPending}
                      onClick={() => void decide(p, "confirm")}
                    >
                      <Check size={14} strokeWidth={2} className="mr-1" />
                      Confirm
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
