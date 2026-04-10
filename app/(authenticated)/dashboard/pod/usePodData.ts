"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";
import type { Milestone, Pod, Session } from "@/types/accelerator";

export interface PodMember {
  uid: string;
  name: string;
  handle: string;
  avatarUrl: string | null;
  oneLiner: string | null;
  tags: string[];
  track: string;
  /** Populated by API when available */
  vouchCount?: number;
}

interface PodData {
  pod: Pod | null;
  members: PodMember[];
  milestones: Milestone[];
  session: Session | null;
  loading: boolean;
  error: string | null;
}

export function usePodData(): PodData {
  const { user, loading: authLoading } = useAuthStore();

  const [pod, setPod] = useState<Pod | null>(null);
  const [members, setMembers] = useState<PodMember[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPodData = useCallback(async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);

    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        setError("Not signed in");
        setLoading(false);
        return;
      }

      const idToken = await currentUser.getIdToken();
      const headers = { Authorization: `Bearer ${idToken}` };
      const signal = controller.signal;

      // Fetch pod info + members
      const podRes = await fetch("/api/builder/pod", { headers, signal });
      if (!podRes.ok) {
        if (podRes.status === 404) {
          setError("not-in-pod");
        } else {
          setError("Failed to load pod");
        }
        setLoading(false);
        return;
      }

      const podData = (await podRes.json()) as {
        pod: Pod;
        members: PodMember[];
      };
      setPod(podData.pod);
      setMembers(podData.members);

      // Fetch milestones and session in parallel
      const [milestonesRes, sessionRes] = await Promise.all([
        fetch("/api/builder/pod/milestones", { headers, signal }).catch(
          () => null,
        ),
        podData.pod.cohortId
          ? fetch(`/api/cohorts/${podData.pod.cohortId}/sessions?current=1`, {
              headers,
              signal,
            }).catch(() => null)
          : Promise.resolve(null),
      ]);

      if (milestonesRes?.ok) {
        const data = (await milestonesRes.json()) as {
          milestones: Milestone[];
        };
        setMilestones(data.milestones ?? []);
      }

      if (sessionRes?.ok) {
        const data = (await sessionRes.json()) as {
          session: Session | null;
        };
        setSession(data.session ?? null);
      }

      setLoading(false);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        toast.error("Pod data took too long to load.");
      }
      setError("Failed to load pod");
      setLoading(false);
    } finally {
      clearTimeout(timeout);
    }
  }, []);

  useEffect(() => {
    if (authLoading) {
      return;
    }
    if (!user) {
      setError("Not signed in");
      setLoading(false);
      return;
    }
    void fetchPodData();
  }, [user, authLoading, fetchPodData]);

  return { pod, members, milestones, session, loading, error };
}
