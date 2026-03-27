"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { celebrateMilestone } from "@/lib/celebrate";
import { useAuthStore } from "@/stores/authStore";
import type {
  Builder,
  Organization,
  Pod,
  Project,
  Vouch,
  Week,
  WeeklyMilestone,
  WorkEntry,
  Opportunity,
} from "@/types/accelerator";

export interface LegacyWorkspace {
  id: string;
  code?: string;
  projectName?: string;
  description?: string;
  oneLiner?: string;
  stage?: string;
  category?: string;
  isPublic?: boolean;
  projectUrl?: string;
  valueProposition?: string;
  lastModified: string | null;
  createdAt: string | null;
}

export interface PodMember {
  uid: string;
  name: string;
  handle: string;
  track: string;
  currentWeek?: number;
  [key: string]: unknown;
}

type ViewState =
  | "loading"
  | "not-signed-in"
  | "not-builder"
  | "dashboard"
  | "error";

export function useDashboardData() {
  const { user, loading: authLoading } = useAuthStore();

  const [viewState, setViewState] = useState<ViewState>("loading");
  const [builder, setBuilder] = useState<Builder | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [milestones, setMilestones] = useState<WeeklyMilestone[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [podMembers, setPodMembers] = useState<PodMember[]>([]);
  const [podMilestones, setPodMilestones] = useState<WeeklyMilestone[]>([]);
  const [pod, setPod] = useState<Pod | null>(null);
  const [vouches, setVouches] = useState<Vouch[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [workEntries, setWorkEntries] = useState<WorkEntry[]>([]);
  const [legacyWorkspaces, setLegacyWorkspaces] = useState<LegacyWorkspace[]>(
    [],
  );
  const [podNewComments, setPodNewComments] = useState(0);
  const refreshIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const [refreshAgo, setRefreshAgo] = useState("");

  // Update "time ago" label every 10 seconds
  useEffect(() => {
    if (!lastRefreshed) {
      return;
    }
    const tick = () => {
      const seconds = Math.floor((Date.now() - lastRefreshed.getTime()) / 1000);
      if (seconds < 10) {
        setRefreshAgo("Updated just now");
      } else if (seconds < 60) {
        setRefreshAgo(`Updated ${seconds}s ago`);
      } else {
        setRefreshAgo(`Updated ${Math.floor(seconds / 60)}m ago`);
      }
    };
    tick();
    const id = setInterval(tick, 10000);
    return () => clearInterval(id);
  }, [lastRefreshed]);

  // Compute new-comment count from pod milestones
  useEffect(() => {
    if (!pod || podMilestones.length === 0) {
      return;
    }
    const key = `buffalo-pod-seen-${pod.id}`;
    const stored = localStorage.getItem(key);
    const lastSeen = stored ? Number(stored) : 0;
    if (!lastSeen) {
      return;
    }
    let total = 0;
    for (const m of podMilestones) {
      if (!m.comments) {
        continue;
      }
      for (const c of m.comments) {
        if (!c.createdAt) {
          continue;
        }
        const ts =
          c.createdAt instanceof Date
            ? c.createdAt.getTime()
            : new Date(String(c.createdAt)).getTime();
        if (!isNaN(ts) && ts > lastSeen) {
          total++;
        }
      }
    }
    setPodNewComments(total);
  }, [pod, podMilestones]);

  const fetchData = useCallback(async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);

    try {
      const { getAuth } = await import("firebase/auth");
      const firebaseAuth = getAuth();
      const currentUser = firebaseAuth.currentUser;
      if (!currentUser) {
        setViewState("not-signed-in");
        return;
      }

      const idToken = await currentUser.getIdToken();
      const headers = { Authorization: `Bearer ${idToken}` };
      const signal = controller.signal;

      const builderRes = await fetch("/api/builder", { headers, signal });

      if (!builderRes.ok) {
        if (builderRes.status >= 500) {
          setViewState("error");
        } else {
          setViewState("not-builder");
        }
        return;
      }

      const builderData = (await builderRes.json()) as {
        builder: Builder | null;
      };

      if (!builderData.builder) {
        setViewState("not-builder");
        return;
      }

      setBuilder(builderData.builder);
      if (builderData.builder.handle) {
        useAuthStore.getState().setBuilderHandle(builderData.builder.handle);
      }
      useAuthStore
        .getState()
        .setBuilderMode(builderData.builder.mode ?? "solo");

      const parallelFetches: Promise<Response | null>[] = [
        fetch("/api/builder/milestones", { headers, signal }).catch(() => null),
        fetch("/api/opportunities", { headers, signal }).catch(() => null),
        fetch("/api/builder/projects", { headers, signal }).catch(() => null),
        fetch("/api/builder/vouches", { headers, signal }).catch(() => null),
        fetch("/api/builder/organizations", { headers, signal }).catch(
          () => null,
        ),
        fetch("/api/builder/work-entries?limit=50", { headers, signal }).catch(
          () => null,
        ),
        fetch("/api/builder/workspaces", { headers, signal }).catch(() => null),
      ];

      // Fetch pod data if builder has a pod
      if (builderData.builder.podId) {
        parallelFetches.push(
          fetch("/api/pod", { headers, signal }).catch(() => null),
        );
      }

      const [
        milestonesRes,
        oppsRes,
        projectsRes,
        vouchesRes,
        orgsRes,
        workEntriesRes,
        workspacesRes,
        podRes,
      ] = await Promise.all(parallelFetches);

      if (milestonesRes?.ok) {
        const milestonesData = (await milestonesRes.json()) as {
          milestones: WeeklyMilestone[];
        };
        setMilestones(milestonesData.milestones ?? []);
      } else if (milestonesRes && !milestonesRes.ok) {
        toast.error("Couldn\u2019t load milestones. Some data may be missing.");
      }

      if (oppsRes?.ok) {
        const oppsData = (await oppsRes.json()) as {
          opportunities: Opportunity[];
        };
        setOpportunities(oppsData.opportunities ?? []);
      }
      // Opportunities is non-critical — fail silently instead of toasting
      // on every dashboard load when the collection/index doesn't exist yet.

      if (projectsRes?.ok) {
        const projectsData = (await projectsRes.json()) as {
          projects: Project[];
        };
        setProjects(projectsData.projects ?? []);
      }

      if (vouchesRes?.ok) {
        const vouchesData = (await vouchesRes.json()) as {
          vouches: Vouch[];
        };
        setVouches(vouchesData.vouches ?? []);
      }

      if (orgsRes?.ok) {
        const orgsData = (await orgsRes.json()) as {
          organizations: Organization[];
        };
        setOrganizations(orgsData.organizations ?? []);
      }

      if (workEntriesRes?.ok) {
        const workEntriesData = (await workEntriesRes.json()) as {
          entries: WorkEntry[];
        };
        setWorkEntries(workEntriesData.entries ?? []);
      }

      if (workspacesRes?.ok) {
        const workspacesData = (await workspacesRes.json()) as {
          workspaces: LegacyWorkspace[];
        };
        setLegacyWorkspaces(workspacesData.workspaces ?? []);
      }

      if (podRes?.ok) {
        const podData = (await podRes.json()) as {
          pod: Pod | null;
          members: PodMember[];
          milestones: WeeklyMilestone[];
        };
        setPod(podData.pod);
        setPodMembers(podData.members ?? []);
        setPodMilestones(podData.milestones ?? []);
      }

      setViewState("dashboard");
      setLastRefreshed(new Date());
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        toast.error("Dashboard took too long to load. Please try again.");
      }
      setViewState("error");
    } finally {
      clearTimeout(timeout);
    }
  }, []);

  useEffect(() => {
    if (authLoading) {
      return;
    }
    if (!user) {
      setViewState("not-signed-in");
      return;
    }
    void fetchData();
  }, [user, authLoading, fetchData]);

  // Periodic 60-second silent refresh
  useEffect(() => {
    if (viewState !== "dashboard") {
      return;
    }

    refreshIntervalRef.current = setInterval(() => {
      void fetchData();
    }, 60000);

    return () => {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current);
      }
    };
  }, [viewState, fetchData]);

  const handleSubmitMilestone = useCallback(
    async (data: {
      shipped: string;
      learned: string;
      next: string;
      evidenceLinks: string[];
    }) => {
      if (!builder) {
        return;
      }
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
      }

      const week = (
        builder.mode === "solo"
          ? Math.min(milestones.length + 1, 5)
          : (builder.currentWeek ?? 1)
      ) as Week;

      // Optimistic update: add milestone to local state immediately
      const optimisticMilestone: WeeklyMilestone = {
        id: `${builder.uid}_week${week}`,
        builderId: builder.uid,
        podId: builder.podId ?? "",
        week,
        shipped: data.shipped,
        learned: data.learned,
        next: data.next,
        evidenceLinks: data.evidenceLinks,
        comments: [],
        submittedAt: new Date(),
      };
      const previousMilestones = milestones;
      const previousBuilder = builder;
      setMilestones((prev) => [...prev, optimisticMilestone]);

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/builder/milestones", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ week, ...data }),
      });

      if (!res.ok) {
        // Revert optimistic update
        setMilestones(previousMilestones);
        setBuilder(previousBuilder);
        const errorData: { error?: string } | null = await res
          .json()
          .then((d: { error?: string }) => d)
          .catch(() => null);
        toast.error(
          errorData?.error ??
            "Couldn't submit your milestone. Please try again.",
        );
        return;
      }
      const result = (await res.json()) as {
        completed?: boolean;
        currentWeek?: number;
      };

      // Update builder locally if server indicates week advancement
      if (result.currentWeek && result.currentWeek !== builder.currentWeek) {
        setBuilder((prev) =>
          prev ? { ...prev, currentWeek: result.currentWeek as Week } : prev,
        );
      }
      if (result.completed) {
        setBuilder((prev) =>
          prev ? { ...prev, status: "completed" as const } : prev,
        );
        celebrateMilestone({
          week,
          handle: builder.handle,
          isCompletion: true,
        });
      } else {
        celebrateMilestone({
          week,
          handle: builder.handle,
        });
      }
    },
    [builder, milestones],
  );

  const handleUpdateMilestone = useCallback(
    async (
      week: Week,
      data: {
        shipped: string;
        learned: string;
        next: string;
        evidenceLinks: string[];
      },
    ) => {
      if (!builder) {
        return;
      }
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
      }

      // Optimistic update: replace existing milestone data locally
      const previousMilestones = milestones;
      setMilestones((prev) =>
        prev.map((m) =>
          m.week === week ? { ...m, ...data, updatedAt: new Date() } : m,
        ),
      );

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/builder/milestones", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ week, ...data }),
      });

      if (!res.ok) {
        // Revert optimistic update
        setMilestones(previousMilestones);
        const errorData: { error?: string } | null = await res
          .json()
          .then((d: { error?: string }) => d)
          .catch(() => null);
        toast.error(
          errorData?.error ??
            "Couldn't update your milestone. Please try again.",
        );
        return;
      }

      toast.success(`Week ${week} milestone updated!`);
    },
    [builder, milestones],
  );

  return {
    viewState,
    setViewState,
    builder,
    setBuilder,
    projects,
    setProjects,
    milestones,
    setMilestones,
    opportunities,
    vouches,
    organizations,
    workEntries,
    legacyWorkspaces,
    podMembers,
    podMilestones,
    pod,
    podNewComments,
    refreshAgo,
    fetchData,
    handleSubmitMilestone,
    handleUpdateMilestone,
  };
}
