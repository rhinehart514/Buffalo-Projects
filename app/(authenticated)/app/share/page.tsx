"use client";

import {
  ArrowUpRight,
  Copy,
  ExternalLink,
  Link2,
  Mail,
  Send,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { useDashboardData } from "../hooks/useDashboardData";

import {
  Badge,
  Button,
  EmptyState,
  MetricTile,
  PageHeader,
  PageShell,
  Skeleton,
  Surface,
} from "@/components/ui-next";
import { getIdToken } from "@/lib/getIdToken";
import type { Project } from "@/types/accelerator";

function dateToTime(value: Date | string | undefined | null) {
  if (!value) {
    return 0;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function publicProjectPath(handle: string, project: Project) {
  const path = `/b/${handle}/${project.slug || project.id}`;
  if (project.privacy === "link" && project.shareToken) {
    return `${path}?token=${encodeURIComponent(project.shareToken)}`;
  }
  return path;
}

export default function AppSharePage() {
  const { viewState, builder, projects, launches, campaigns, workEntries } =
    useDashboardData();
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
        body: JSON.stringify({ note: "Proof page share kit" }),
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
          title="Share kit unavailable"
          description="We could not load your profile. Refresh your session, then come back to copy profile links, project links, and proof snippets."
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
  const emailSnippet = `Here is my Buffalo Projects profile with projects and proof: ${publicUrl}`;
  const socialSnippet = strongestProject
    ? `I added proof for ${strongestProject.title}: ${projectUrl}`
    : `I put together my Buffalo Projects profile: ${publicUrl}`;
  const mailtoHref = `mailto:?subject=${encodeURIComponent(
    `${builder.name}'s project-backed profile`,
  )}&body=${encodeURIComponent(emailSnippet)}`;

  return (
    <PageShell contentClassName="max-w-[1100px]">
      <PageHeader
        eyebrow="Share/export"
        title="Share proof that travels."
        description="Copy profile links, project links, vouch requests, and application snippets after the profile has enough proof to inspect."
        actions={
          <Button asChild variant="secondary" leftIcon={<ExternalLink />}>
            <Link href={`/b/${builder.handle}`}>Open public page</Link>
          </Button>
        }
      />

      <div className="grid gap-3 md:grid-cols-4">
        <MetricTile
          value={shareableProjects.length}
          label="Shareable projects"
        />
        <MetricTile value={workEntries.length} label="Captured proof" />
        <MetricTile value={launches.length} label="Share goals" />
        <MetricTile value={campaigns.length} label="Tracked shares" />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Surface variant="raised" radius="xl" padding="xl">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <Badge
                variant="blue"
                size="sm"
                animated={false}
                className="rounded-full"
              >
                Primary profile link
              </Badge>
              <h2 className="mt-3 text-[22px] font-semibold tracking-normal text-foreground">
                {builder.name}&apos;s project-backed profile
              </h2>
              <p className="mt-2 max-w-[620px] text-sm leading-6 text-foreground-secondary">
                Lead with this when someone needs the full context: identity,
                projects, evidence, vouches, and current ask.
              </p>
            </div>
            <Button
              type="button"
              leftIcon={<Copy />}
              onClick={() => void copyText("Proof page link", publicUrl)}
            >
              Copy link
            </Button>
          </div>
          <Surface variant="solid" radius="md" padding="md" className="mt-5">
            <p className="truncate font-mono text-sm text-foreground-secondary">
              {publicUrl}
            </p>
          </Surface>

          <div className="mt-6 grid gap-3 md:grid-cols-2">
            <ShareAction
              icon={<Link2 />}
              title="Copy project link"
              body={
                strongestProject
                  ? strongestProject.title
                  : "Add one project before sending a project-specific proof link."
              }
              disabled={!strongestProject}
              onClick={() => void copyText("Project link", projectUrl)}
            />
            <ShareAction
              icon={<Send />}
              title="Copy share snippet"
              body="Short enough for LinkedIn, email, or a warm intro."
              onClick={() => void copyText("Share snippet", socialSnippet)}
            />
            <ShareAction
              icon={<Mail />}
              title="Open email draft"
              body="Use this when the next move is a direct send."
              href={mailtoHref}
            />
            <ShareAction
              icon={<ShieldCheck />}
              title="Request a vouch"
              body="Turn outside validation into inspectable proof."
              loading={vouchLoading}
              onClick={() => void copyVouchLink()}
            />
          </div>
        </Surface>

        <aside className="space-y-5">
          <Surface variant="panel" radius="xl" padding="lg">
            <h2 className="text-[16px] font-semibold text-foreground">
              Send order
            </h2>
            <div className="mt-4 space-y-3">
              {[
                "Send the strongest project link first.",
                "Ask for one specific vouch after they review it.",
                "Use analytics to see whether they opened or clicked.",
              ].map((item, index) => (
                <div key={item} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-glass-border bg-glass-fill text-xs text-foreground">
                    {index + 1}
                  </span>
                  <p className="text-sm leading-6 text-foreground-secondary">
                    {item}
                  </p>
                </div>
              ))}
            </div>
          </Surface>

          <Surface variant="panel" radius="xl" padding="lg">
            <h2 className="text-[16px] font-semibold text-foreground">
              Shareable projects
            </h2>
            <div className="mt-4 space-y-2">
              {shareableProjects.length > 0 ? (
                shareableProjects.slice(0, 4).map((project) => (
                  <Link
                    key={project.id}
                    href={publicProjectPath(builder.handle, project)}
                    className="flex items-center justify-between gap-3 rounded-[14px] border border-glass-border bg-glass-fill px-3 py-2 text-sm transition-colors hover:border-glass-border-hover hover:bg-glass-fill-elevated"
                  >
                    <span className="truncate text-foreground">
                      {project.title}
                    </span>
                    <ArrowUpRight
                      size={14}
                      strokeWidth={1.5}
                      className="shrink-0 text-foreground-secondary"
                    />
                  </Link>
                ))
              ) : (
                <p className="text-sm leading-6 text-foreground-secondary">
                  Publish or link-share one project to unlock project-specific
                  sharing.
                </p>
              )}
            </div>
          </Surface>
        </aside>
      </div>
    </PageShell>
  );
}

function ShareAction({
  icon,
  title,
  body,
  href,
  disabled = false,
  loading = false,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  href?: string;
  disabled?: boolean;
  loading?: boolean;
  onClick?: () => void;
}) {
  const content = (
    <>
      <div className="flex items-center gap-2 text-foreground">
        <span className="text-foreground-secondary [&_svg]:h-4 [&_svg]:w-4">
          {icon}
        </span>
        <span className="text-sm font-semibold">
          {loading ? "Working" : title}
        </span>
      </div>
      <p className="mt-2 text-left text-xs leading-5 text-foreground-secondary">
        {body}
      </p>
    </>
  );

  const className =
    "block rounded-[16px] border border-glass-border bg-glass-fill p-4 transition-colors hover:border-glass-border-hover hover:bg-glass-fill-elevated disabled:cursor-not-allowed disabled:opacity-50";

  if (href) {
    return (
      <a href={href} className={className}>
        {content}
      </a>
    );
  }

  return (
    <button
      type="button"
      className={className}
      disabled={disabled || loading}
      onClick={onClick}
    >
      {content}
    </button>
  );
}
