import { useCallback, useEffect, useState } from "react";

import { getIdToken } from "@/lib/getIdToken";
import { useAuthStore } from "@/stores/authStore";
import type { ProjectRole } from "@/types/accelerator";

export interface PendingInvite {
  id: string;
  projectId: string;
  role: ProjectRole;
  status: string;
  inviteToken?: string;
  createdAt: string;
  projectTitle: string;
  inviterName: string;
}

interface UsePendingInvitesReturn {
  invites: PendingInvite[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  respondToInvite: (
    inviteToken: string,
    action: "accept" | "decline",
  ) => Promise<boolean>;
}

export function usePendingInvites(): UsePendingInvitesReturn {
  const { user, loading: authLoading } = useAuthStore();
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchInvites = useCallback(async () => {
    if (!user) {
      setInvites([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const token = await getIdToken();
      if (!token) {
        setInvites([]);
        setLoading(false);
        return;
      }

      const res = await fetch("/api/builder/me/invites", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        throw new Error("Failed to fetch invites");
      }

      const data = (await res.json()) as { invites: PendingInvite[] };
      setInvites(data.invites ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
      setInvites([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  const respondToInvite = useCallback(
    async (inviteToken: string, action: "accept" | "decline") => {
      try {
        const token = await getIdToken();
        if (!token) {
          return false;
        }

        const res = await fetch(`/api/invites/${inviteToken}`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ action }),
        });

        if (!res.ok) {
          return false;
        }

        // Remove from local state
        setInvites((prev) =>
          prev.filter((inv) => inv.inviteToken !== inviteToken),
        );
        return true;
      } catch {
        return false;
      }
    },
    [],
  );

  useEffect(() => {
    if (!authLoading) {
      void fetchInvites();
    }
  }, [authLoading, fetchInvites]);

  return {
    invites,
    loading,
    error,
    refresh: fetchInvites,
    respondToInvite,
  };
}
