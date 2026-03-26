"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";
import type {
  Builder,
  Project,
  Vouch,
  WeeklyMilestone,
  WorkEntry,
} from "@/types/accelerator";

interface ProfileData {
  builder: Builder | null;
  projects: Project[];
  milestones: WeeklyMilestone[];
  vouches: Vouch[];
  workEntries: WorkEntry[];
  loading: boolean;
  error: string | null;
}

export function useProfileData(): ProfileData {
  const { user, loading: authLoading } = useAuthStore();

  const [builder, setBuilder] = useState<Builder | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [milestones, setMilestones] = useState<WeeklyMilestone[]>([]);
  const [vouches, setVouches] = useState<Vouch[]>([]);
  const [workEntries, setWorkEntries] = useState<WorkEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);

    try {
      const { getAuth } = await import("firebase/auth");
      const firebaseAuth = getAuth();
      const currentUser = firebaseAuth.currentUser;
      if (!currentUser) {
        setError("Not signed in");
        setLoading(false);
        return;
      }

      const idToken = await currentUser.getIdToken();
      const headers = { Authorization: `Bearer ${idToken}` };
      const signal = controller.signal;

      // Fetch builder first — everything else depends on it
      const builderRes = await fetch("/api/builder", { headers, signal });

      if (!builderRes.ok) {
        setError("Could not load profile");
        setLoading(false);
        return;
      }

      const builderData = (await builderRes.json()) as {
        builder: Builder | null;
      };

      if (!builderData.builder) {
        setError("No builder profile found");
        setLoading(false);
        return;
      }

      setBuilder(builderData.builder);

      // Fetch remaining data in parallel
      const [projectsRes, milestonesRes, vouchesRes, workEntriesRes] =
        await Promise.all([
          fetch("/api/builder/projects", { headers, signal }).catch(() => null),
          fetch("/api/builder/milestones", { headers, signal }).catch(
            () => null,
          ),
          fetch("/api/builder/vouches", { headers, signal }).catch(() => null),
          fetch("/api/builder/work-entries?limit=50", {
            headers,
            signal,
          }).catch(() => null),
        ]);

      if (projectsRes?.ok) {
        const data = (await projectsRes.json()) as { projects: Project[] };
        setProjects(data.projects ?? []);
      }

      if (milestonesRes?.ok) {
        const data = (await milestonesRes.json()) as {
          milestones: WeeklyMilestone[];
        };
        setMilestones(data.milestones ?? []);
      }

      if (vouchesRes?.ok) {
        const data = (await vouchesRes.json()) as { vouches: Vouch[] };
        setVouches(data.vouches ?? []);
      }

      if (workEntriesRes?.ok) {
        const data = (await workEntriesRes.json()) as { entries: WorkEntry[] };
        setWorkEntries(data.entries ?? []);
      }

      setError(null);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        toast.error("Profile took too long to load. Please try again.");
      }
      setError("Failed to load profile data");
    } finally {
      clearTimeout(timeout);
      setLoading(false);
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
    void fetchData();
  }, [user, authLoading, fetchData]);

  return {
    builder,
    projects,
    milestones,
    vouches,
    workEntries,
    loading,
    error,
  };
}
