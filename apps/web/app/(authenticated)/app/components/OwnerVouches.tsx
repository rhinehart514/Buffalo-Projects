"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { OwnerVouchPanel, type OwnerVouchItem } from "@/components/ui-next";

/**
 * Owner-facing vouch state — closes the loop's dead end.
 *
 * Until now a builder requested a vouch and never saw it again. This reads
 * /api/builder/me/vouches (pending + completed, self-scoped) so the builder
 * can see "awaiting <name>'s response" and the witness attestations as they
 * land. The vouch is the un-fakeable provenance layer for non-code work, so
 * its state has to be visible, not silent.
 */
export function OwnerVouches({
  leadProjectId,
  onChanged,
}: {
  leadProjectId: string | null;
  onChanged?: () => void;
}) {
  const [vouches, setVouches] = useState<OwnerVouchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [requesting, setRequesting] = useState(false);

  const load = useCallback(async () => {
    try {
      const { getAuth } = await import("firebase/auth");
      const token = await getAuth().currentUser?.getIdToken();
      if (!token) {
        setVouches([]);
        return;
      }
      const res = await fetch("/api/builder/me/vouches", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        setVouches([]);
        return;
      }
      const data = (await res.json()) as { vouches?: OwnerVouchItem[] };
      setVouches(data.vouches ?? []);
    } catch {
      setVouches([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRequest = useCallback(() => {
    if (requesting) {
      return;
    }
    if (!leadProjectId) {
      toast.info("Attach work to a project before requesting a vouch.");
      return;
    }
    setRequesting(true);
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const token = await getAuth().currentUser?.getIdToken();
        if (!token) {
          toast.error("Sign in required");
          return;
        }
        const res = await fetch("/api/builder/me/vouch-tokens", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            projectId: leadProjectId,
            note: "Can you vouch for my work?",
          }),
        });
        if (!res.ok) {
          toast.error("Could not create vouch link");
          return;
        }
        const data = (await res.json()) as { url?: string };
        if (
          data.url &&
          typeof navigator !== "undefined" &&
          navigator.clipboard
        ) {
          await navigator.clipboard.writeText(data.url);
          toast.success("Vouch link copied");
        } else {
          toast.success("Vouch link created");
        }
        await load();
        onChanged?.();
      } catch {
        toast.error("Could not create vouch link");
      } finally {
        setRequesting(false);
      }
    })();
  }, [leadProjectId, requesting, load, onChanged]);

  return (
    <OwnerVouchPanel
      vouches={vouches}
      onRequestVouch={handleRequest}
      isRequesting={requesting}
      isLoading={loading}
    />
  );
}
