"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";
import type { Builder, Pod, WeeklyMilestone } from "@/types/accelerator";

export function useFetchPod() {
  const { user, loading: authLoading } = useAuthStore();
  const [pod, setPod] = useState<Pod | null>(null);
  const [members, setMembers] = useState<Builder[]>([]);
  const [milestones, setMilestones] = useState<WeeklyMilestone[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPod = useCallback(async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
      }

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/pod", {
        headers: { Authorization: `Bearer ${idToken}` },
        signal: controller.signal,
      });

      if (!res.ok) {
        toast.error("Something went wrong loading your pod.");
        setLoading(false);
        return;
      }

      const data = (await res.json()) as {
        pod: Pod | null;
        members: Builder[];
        milestones: WeeklyMilestone[];
      };

      setPod(data.pod);
      setMembers(data.members);
      setMilestones(data.milestones);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        toast.error("Pod took too long to load. Please try again.");
      } else {
        toast.error("Couldn\u2019t load your pod. Please try again.");
      }
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading || !user) {
      return;
    }
    void fetchPod();
  }, [user, authLoading, fetchPod]);

  return { user, pod, members, milestones, setMilestones, loading };
}
