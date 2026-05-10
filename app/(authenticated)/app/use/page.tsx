"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  SendOrderPanel,
  UsableProjectsPanel,
  UseThisProofPanel,
  publicProjectPath,
} from "../components/UseProofPanels";
import { useAppData } from "../hooks/useAppData";

import {
  Button,
  EmptyState,
  PageHeader,
  PageShell,
  Skeleton,
} from "@/components/ui-next";
import { getIdToken } from "@/lib/getIdToken";

function dateToTime(value: Date | string | undefined | null) {
  if (!value) {
    return 0;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

export default function AppUsePage() {
  const { viewState, builder, projects } = useAppData();
  const [vouchLoading, setVouchLoading] = useState(false);
  const [origin, setOrigin] = useState("https://buffaloprojects.com");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const shareableProjects = useMemo(
    () =>
      projects
        .filter(
          (project) =>
            project.privacy === "public" || project.privacy === "link",
        )
        .sort(
          (a, b) => dateToTime(b.lastActiveAt) - dateToTime(a.lastActiveAt),
        ),
    [projects],
  );
  const strongestProject = shareableProjects[0] ?? projects[0] ?? null;

  const copyText = useCallback(async (label: string, value: string) => {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  }, []);

  const copyVouchLink = useCallback(async () => {
    if (vouchLoading) {
      return;
    }
    setVouchLoading(true);
    try {
      const token = await getIdToken();
      if (!token) {
        return;
      }
      const res = await fetch("/api/builder/me/vouch-tokens", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ note: "Use proof: vouch request" }),
      });
      if (!res.ok) {
        throw new Error("Unable to create vouch link");
      }
      const data = (await res.json()) as { url: string };
      await copyText("Vouch link", data.url);
    } catch {
      toast.error("Couldn't create vouch link. Try again.");
    } finally {
      setVouchLoading(false);
    }
  }, [copyText, vouchLoading]);

  if (viewState === "loading") {
    return (
      <PageShell contentClassName="max-w-[1100px]">
        <Skeleton variant="card" className="h-[420px] max-w-[1100px]" />
      </PageShell>
    );
  }

  if (viewState === "error" || viewState === "not-builder" || !builder) {
    return (
      <PageShell contentClassName="max-w-[760px]">
        <EmptyState
          title="Use proof is unavailable"
          description="We could not load your proof page. Refresh your session, then come back to package proof for the next external goal."
          action={{ label: "Review settings", href: "/app/settings" }}
        />
      </PageShell>
    );
  }

  const publicUrl = `${origin}/b/${builder.handle}`;
  const projectUrl =
    strongestProject && builder.handle
      ? `${origin}${publicProjectPath(builder.handle, strongestProject)}`
      : publicUrl;
  const emailSnippet = `Here is my Buffalo Projects proof page with projects, evidence, and vouches: ${publicUrl}`;
  const socialSnippet = strongestProject
    ? `I added proof for ${strongestProject.title}: ${projectUrl}`
    : `I put together my Buffalo Projects proof page: ${publicUrl}`;
  const mailtoHref = `mailto:?subject=${encodeURIComponent(
    `${builder.name}'s project-backed proof`,
  )}&body=${encodeURIComponent(emailSnippet)}`;

  return (
    <PageShell contentClassName="max-w-[1100px]">
      <PageHeader
        eyebrow="Use"
        title="Package proof for a real next step."
        description="Choose the situation, copy the right artifact, request validation, or route the work toward an opportunity or cohort."
        actions={
          <Button asChild variant="secondary" leftIcon={<ExternalLink />}>
            <Link href={`/b/${builder.handle}`}>Open proof page</Link>
          </Button>
        }
      />

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <UseThisProofPanel
          builder={builder}
          publicUrl={publicUrl}
          strongestProject={strongestProject}
          vouchLoading={vouchLoading}
          mailtoHref={mailtoHref}
          onCopyProofLink={() => void copyText("Proof page link", publicUrl)}
          onCopyProjectLink={() => void copyText("Project link", projectUrl)}
          onCopySendSnippet={() => void copyText("Send snippet", socialSnippet)}
          onCopyVouchLink={() => void copyVouchLink()}
        />

        <aside className="space-y-5">
          <SendOrderPanel />
          <UsableProjectsPanel
            builderHandle={builder.handle}
            projects={shareableProjects}
          />
        </aside>
      </div>
    </PageShell>
  );
}
