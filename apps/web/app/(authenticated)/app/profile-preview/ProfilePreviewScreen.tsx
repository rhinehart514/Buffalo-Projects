"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { RecordBento } from "../../../(profile)/b/[handle]/components/RecordBento";

import { Button, ButtonLink } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";
import type { PublicBuilderRecordProjection } from "@/composition/publicBuilderReads";
import { DEFAULT_PROFILE_THEME } from "@/constants/profileThemes";
import { Eye, RotateCcw } from "@/icons";
import { curateProjects } from "@/lib/curation";
import { getIdToken } from "@/lib/getIdToken";

type PreviewState =
  | { status: "loading" }
  | { status: "error" }
  | {
      status: "ready";
      profile: PublicBuilderRecordProjection;
      renderedAt: number;
    };

interface OwnerPreviewPayload {
  profile: PublicBuilderRecordProjection;
}

export function ProfilePreviewScreen() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<PreviewState>({ status: "loading" });

  const loadPreview = useCallback(async (signal: AbortSignal) => {
    setState({ status: "loading" });
    try {
      const token = await getIdToken();
      if (!token) {
        setState({ status: "error" });
        return;
      }
      const response = await fetch("/api/builder/me/profile-preview", {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      });
      if (!response.ok) {
        setState({ status: "error" });
        return;
      }
      // SAFETY: this authenticated, no-store endpoint owns the complete public
      // Profile projection and is contract-tested not to admit private Projects.
      const payload = (await response.json()) as OwnerPreviewPayload;
      setState({
        status: "ready",
        profile: payload.profile,
        renderedAt: Date.now(),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      setState({ status: "error" });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadPreview(controller.signal);
    return () => controller.abort();
  }, [attempt, loadPreview]);

  if (state.status === "loading") {
    return (
      <div className="flex min-h-[70dvh] items-center justify-center px-6">
        <p role="status" className="text-sm text-foreground-secondary">
          Building your private preview…
        </p>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="flex min-h-[70dvh] items-center justify-center px-6">
        <Surface
          variant="panel"
          radius="lg"
          padding="lg"
          className="max-w-md text-center"
        >
          <h1 className="text-xl font-semibold text-foreground">
            The Profile preview could not load.
          </h1>
          <p className="mt-2 text-sm leading-6 text-foreground-secondary">
            Your Profile and private work were not changed.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAttempt((current) => current + 1)}
            >
              Try again
            </Button>
            <ButtonLink render={<Link href="/app/profile" />} variant="ghost">
              Back to Profile
            </ButtonLink>
          </div>
        </Surface>
      </div>
    );
  }

  const { profile } = state;
  const { featured, foreground, quiet } = curateProjects(profile.projects);
  const featuredProject = featured ?? foreground[0] ?? null;
  const otherProjects = [...foreground, ...quiet].filter(
    (project) => project.id !== featuredProject?.id,
  );
  const visibleWorkEntries = profile.workEntries.filter(
    (entry) => !entry.narrative,
  );

  return (
    <div
      data-profile-theme={profile.theme ?? DEFAULT_PROFILE_THEME}
      className="min-h-screen bg-background"
    >
      <div className="sticky top-0 z-10 border-b border-border bg-card px-6 py-4 md:px-8">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Eye size={16} aria-hidden /> Private profile preview
            </p>
            <p className="mt-0.5 text-xs text-foreground-secondary">
              Only you can open this preview. It shows saved profile details and
              public work.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setAttempt((current) => current + 1)}
            >
              <RotateCcw size={16} aria-hidden />
              Refresh preview
            </Button>
            <ButtonLink
              render={<Link href="/app/profile" />}
              variant="secondary"
              size="sm"
            >
              Edit profile
            </ButtonLink>
          </div>
        </div>
      </div>
      <div className="relative mx-auto flex max-w-[1180px] flex-col gap-10 px-6 pb-20 pt-8 md:gap-12 md:px-8 md:pb-28 md:pt-10">
        <RecordBento
          builder={profile.builder}
          shownSkills={profile.shownSkills}
          preview
          handle={profile.builder.handle}
          featuredProject={featuredProject}
          otherProjects={otherProjects}
          vouches={profile.vouches}
          projectCount={profile.projects.length}
          vouchCount={profile.vouches.length}
          workEntryCount={visibleWorkEntries.length}
          githubStats={profile.builder.githubStats}
          nowMs={state.renderedAt}
          organizationCredits={profile.organizationCredits}
        />
      </div>
    </div>
  );
}
