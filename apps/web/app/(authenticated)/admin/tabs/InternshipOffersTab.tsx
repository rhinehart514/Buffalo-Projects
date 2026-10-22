"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import { ADMIN_PANEL_CLASS, formatTimestamp } from "../components/AdminAtoms";

import { Button } from "@/components/ui/Button";
import {
  AdminInternshipOfferSchema,
  OFFER_STATUSES,
  type AdminInternshipOffer,
  type OfferStatus,
} from "@/jobs/internshipOffers/schema";
import { getIdToken } from "@/lib/getIdToken";
import { logger } from "@/utils/logger";

const STATUS_LABELS: Record<OfferStatus, string> = {
  pending: "Waiting",
  approved: "Approved",
  declined: "Declined",
};

/**
 * Internships companies offered from /internships/offer. Nothing is public
 * until it is approved here; check the company and contact first.
 */
export function InternshipOffersTab() {
  const [status, setStatus] = useState<OfferStatus>("pending");
  const [offers, setOffers] = useState<AdminInternshipOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deciding, setDeciding] = useState<string | null>(null);

  const load = useCallback(async (selected: OfferStatus) => {
    setLoading(true);
    setError(null);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        setError("Not authenticated");
        return;
      }
      const res = await fetch(
        `/api/admin/internship-offers?status=${selected}`,
        {
          headers: { Authorization: `Bearer ${idToken}` },
        },
      );
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = z
        .object({
          data: z.object({ offers: z.array(AdminInternshipOfferSchema) }),
        })
        .parse(await res.json());
      setOffers(json.data.offers);
    } catch (err) {
      logger.error("Failed to load admin/internship-offers:", err);
      setError("Failed to load internship offers");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(status);
  }, [load, status]);

  async function decide(id: string, decision: "approve" | "decline") {
    setDeciding(id);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        setError("Not authenticated");
        return;
      }
      const res = await fetch("/api/admin/internship-offers", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id, decision }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      setOffers((current) => current.filter((offer) => offer.id !== id));
    } catch (err) {
      logger.error("Failed to decide internship offer:", err);
      setError("Could not save that decision");
    } finally {
      setDeciding(null);
    }
  }

  return (
    <section className={`${ADMIN_PANEL_CLASS} font-sans`}>
      <div className="flex flex-wrap items-center gap-2">
        {OFFER_STATUSES.map((value) => (
          <Button
            key={value}
            size="sm"
            variant={value === status ? "primary" : "outline"}
            onClick={() => setStatus(value)}
          >
            {STATUS_LABELS[value]}
          </Button>
        ))}
      </div>
      {loading ? (
        <p role="status" className="py-10 text-center text-sm">
          Loading internship offers…
        </p>
      ) : error ? (
        <p role="alert" className="py-10 text-center text-sm">
          {error}
        </p>
      ) : offers.length === 0 ? (
        <p className="py-10 text-center text-sm text-foreground-secondary">
          No {STATUS_LABELS[status].toLowerCase()} offers.
        </p>
      ) : (
        <ul className="mt-6 grid gap-4">
          {offers.map((offer) => (
            <li key={offer.id} className="rounded-lg border border-border p-4">
              <p className="text-sm font-semibold">
                {offer.title} · {offer.company}
              </p>
              <p className="mt-1 text-xs text-foreground-secondary">
                {offer.area} · {offer.season} {offer.startYear} · {offer.pay}
                {offer.payDetail ? ` (${offer.payDetail})` : ""} ·{" "}
                {offer.workMode} · {offer.location}
              </p>
              <p className="mt-2 text-sm">{offer.summary}</p>
              <p className="mt-2 text-xs text-foreground-secondary">
                Contact: {offer.contactName}, {offer.contactEmail} · Site:{" "}
                {offer.companySite}
                {offer.postingUrl ? ` · Posting: ${offer.postingUrl}` : ""} ·
                Sent {formatTimestamp(offer.createdAt)}
              </p>
              {status === "pending" ? (
                <div className="mt-3 flex gap-2">
                  <Button
                    size="sm"
                    disabled={deciding === offer.id}
                    onClick={() => void decide(offer.id, "approve")}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={deciding === offer.id}
                    onClick={() => void decide(offer.id, "decline")}
                  >
                    Decline
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
