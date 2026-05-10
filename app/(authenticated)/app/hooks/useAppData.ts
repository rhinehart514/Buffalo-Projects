"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { celebrateMilestone } from "@/lib/celebrate";
import { useAuthStore } from "@/stores/authStore";
import type {
  Builder,
  Campaign,
  Launch,
  Milestone,
  Project,
  ProjectUpdate,
  ProofSuggestion,
  ResponseEvent,
  Vouch,
  Week,
  WorkEntry,
  Opportunity,
} from "@/types/accelerator";

type ViewState =
  | "loading"
  | "not-signed-in"
  | "not-builder"
  | "ready"
  | "error";

export function useAppData() {
  const { user, loading: authLoading } = useAuthStore();

  const [viewState, setViewState] = useState<ViewState>("loading");
  const [builder, setBuilder] = useState<Builder | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [launches, setLaunches] = useState<Launch[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [responseEvents, setResponseEvents] = useState<ResponseEvent[]>([]);
  const [projectUpdates, setProjectUpdates] = useState<ProjectUpdate[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [vouches, setVouches] = useState<Vouch[]>([]);
  const [workEntries, setWorkEntries] = useState<WorkEntry[]>([]);
  const [proofSuggestions, setProofSuggestions] = useState<ProofSuggestion[]>(
    [],
  );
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
        fetch("/api/builder/launches", { headers, signal }).catch(() => null),
        fetch("/api/builder/campaigns", { headers, signal }).catch(() => null),
        fetch("/api/builder/response-events", { headers, signal }).catch(
          () => null,
        ),
        fetch("/api/builder/updates", { headers, signal }).catch(() => null),
        fetch("/api/builder/vouches", { headers, signal }).catch(() => null),
        fetch("/api/builder/work-entries?limit=50", { headers, signal }).catch(
          () => null,
        ),
        fetch("/api/builder/proof-suggestions?status=pending&limit=20", {
          headers,
          signal,
        }).catch(() => null),
      ];

      const [
        milestonesRes,
        oppsRes,
        projectsRes,
        launchesRes,
        campaignsRes,
        responseEventsRes,
        projectUpdatesRes,
        vouchesRes,
        workEntriesRes,
        proofSuggestionsRes,
      ] = await Promise.all(parallelFetches);

      if (milestonesRes?.ok) {
        const milestonesData = (await milestonesRes.json()) as {
          milestones: Milestone[];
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
      // on every app load when the collection/index doesn't exist yet.

      if (projectsRes?.ok) {
        const projectsData = (await projectsRes.json()) as {
          projects: Project[];
        };
        setProjects(projectsData.projects ?? []);
      }

      if (launchesRes?.ok) {
        const launchesData = (await launchesRes.json()) as {
          launches: Launch[];
        };
        setLaunches(launchesData.launches ?? []);
      }

      if (campaignsRes?.ok) {
        const campaignsData = (await campaignsRes.json()) as {
          campaigns: Campaign[];
        };
        setCampaigns(campaignsData.campaigns ?? []);
      }

      if (responseEventsRes?.ok) {
        const responseEventsData = (await responseEventsRes.json()) as {
          responseEvents: ResponseEvent[];
        };
        setResponseEvents(responseEventsData.responseEvents ?? []);
      }

      if (projectUpdatesRes?.ok) {
        const projectUpdatesData = (await projectUpdatesRes.json()) as {
          updates: ProjectUpdate[];
        };
        setProjectUpdates(projectUpdatesData.updates ?? []);
      }

      if (vouchesRes?.ok) {
        const vouchesData = (await vouchesRes.json()) as {
          vouches: Vouch[];
        };
        setVouches(vouchesData.vouches ?? []);
      }

      if (workEntriesRes?.ok) {
        const workEntriesData = (await workEntriesRes.json()) as {
          entries: WorkEntry[];
        };
        setWorkEntries(workEntriesData.entries ?? []);
      }

      if (proofSuggestionsRes?.ok) {
        const proofSuggestionsData = (await proofSuggestionsRes.json()) as {
          suggestions: ProofSuggestion[];
        };
        setProofSuggestions(proofSuggestionsData.suggestions ?? []);
      }

      setViewState("ready");
      setLastRefreshed(new Date());
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        toast.error("The workspace took too long to load. Please try again.");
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
    if (viewState !== "ready") {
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
      const optimisticMilestone: Milestone = {
        id: `${builder.uid}_week${week}`,
        builderId: builder.uid,
        week,
        shipped: data.shipped,
        learned: data.learned,
        next: data.next,
        evidenceLinks: data.evidenceLinks,
        comments: [],
        createdAt: new Date(),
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
    launches,
    setLaunches,
    campaigns,
    setCampaigns,
    responseEvents,
    setResponseEvents,
    projectUpdates,
    setProjectUpdates,
    milestones,
    setMilestones,
    opportunities,
    vouches,
    workEntries,
    proofSuggestions,
    setProofSuggestions,
    refreshAgo,
    fetchData,
    handleSubmitMilestone,
    handleUpdateMilestone,
  };
}
