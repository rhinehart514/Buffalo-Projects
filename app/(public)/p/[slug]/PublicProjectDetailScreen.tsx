"use client";

import { differenceInCalendarDays, formatDistanceToNow } from "date-fns";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  FileText,
  GitBranch,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  Share2,
  ExternalLink,
  Circle,
  Tag as TagIcon,
  Users,
  Video as VideoIcon,
  CheckCircle2,
} from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Skeleton } from "@/components/ui/Skeleton";
import { Badge } from "@/components/unified";
import { Button } from "@/components/unified";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/unified";
import { StageProgressBar } from "@/components/workspace/StageProgressBar";
import { CANVAS_BLOCKS } from "@/constants";
import { firebaseDatabase } from "@/services/firebaseDatabase";
import { useAuthStore } from "@/stores/authStore";
import type {
  CanvasBlockId,
  ProjectDocument,
  ProjectUpdate,
  Workspace,
} from "@/types";
import { getSiteUrl } from "@/utils/env";
import { toPublicProjectFields } from "@/utils/publicProjectMapping";

interface PublicProjectDetailScreenProps {
  workspace: Workspace;
}

const CommentThread = dynamic(
  () =>
    import("@/components/comments/CommentThread").then(
      (module) => module.CommentThread,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-6">
        <Skeleton className="h-5 w-40 rounded-full bg-white/10" />
        <Skeleton className="h-24 w-full rounded-2xl bg-white/10" />
        <Skeleton className="h-10 w-full rounded-2xl bg-white/10" />
      </div>
    ),
  },
);

export function PublicProjectDetailScreen({
  workspace,
}: PublicProjectDetailScreenProps) {
  const router = useRouter();
  const feedbackSectionRef = useRef<HTMLDivElement | null>(null);
  const baseUrl = getSiteUrl();
  const projectSlug = workspace.slug ?? workspace.code;
  const projectUrl = `${baseUrl}/p/${projectSlug}`;
  const ogImageUrl = `${baseUrl}/api/og/${projectSlug}`;
  const currentUser = useAuthStore((state) => state.user);
  const currentUserId = currentUser?.uid ?? null;
  const workspaceOwnerId = workspace.ownerId ?? workspace.userId ?? null;
  const ownerDisplayName =
    workspace.creator && workspace.creator.trim().length > 0
      ? workspace.creator.trim()
      : "Project owner";
  const [commentCount, setCommentCount] = useState<number>(
    workspace.commentCount ?? 0,
  );

  const handleRequireAuth = useCallback(() => {
    router.push(`/signin?redirect=/p/${projectSlug}`);
  }, [projectSlug, router]);

  useEffect(() => {
    void firebaseDatabase.incrementViewCount(workspace.code).catch(() => {
      return;
    });
  }, [workspace.code]);

  const createdDate = useMemo(() => {
    if (!workspace.createdAt) {
      return null;
    }
    const parsed = new Date(workspace.createdAt);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }, [workspace.createdAt]);

  const lastUpdatedDate = useMemo(() => {
    if (!workspace.lastModified) {
      return null;
    }
    const parsed = new Date(workspace.lastModified);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }, [workspace.lastModified]);

  const daysActive = useMemo(() => {
    if (!createdDate) {
      return null;
    }
    const difference = differenceInCalendarDays(new Date(), createdDate) + 1;
    return difference > 0 ? difference : 1;
  }, [createdDate]);

  const canvasSections = useMemo(() => {
    const documentsByBlock = new Map<CanvasBlockId, ProjectDocument[]>();

    (workspace.documents ?? []).forEach((document) => {
      (document.linkedFields ?? []).forEach((blockId) => {
        const next = documentsByBlock.get(blockId) ?? [];
        next.push(document);
        documentsByBlock.set(blockId, next);
      });
    });

    return CANVAS_BLOCKS.map((block) => {
      const content = workspace.bmcData?.[block.id]?.trim() ?? "";
      const evidence = documentsByBlock.get(block.id) ?? [];
      return {
        ...block,
        content,
        evidence,
      };
    });
  }, [workspace.bmcData, workspace.documents]);

  const unlinkedDocuments = useMemo(() => {
    const linked = new Set<string>();
    (workspace.documents ?? []).forEach((document) => {
      (document.linkedFields ?? []).forEach(() => {
        linked.add(document.id);
      });
    });

    return (workspace.documents ?? []).filter(
      (document) => !linked.has(document.id),
    );
  }, [workspace.documents]);

  const formattedLastUpdated = lastUpdatedDate
    ? `Updated ${lastUpdatedDate.toLocaleDateString()}`
    : "—";

  const stats = [
    {
      icon: MessageCircle,
      label: "Comments",
      value: commentCount,
    },
    {
      icon: GitBranch,
      label: "Pivots",
      value: workspace.pivots?.length ?? 0,
    },
    {
      icon: Calendar,
      label: "Days active",
      value: daysActive ?? "—",
    },
  ] as const;

  const handleShare = () => {
    if (navigator.share) {
      void navigator
        .share({
          title: workspace.projectName,
          url: window.location.href,
        })
        .catch(() => {
          void navigator.clipboard.writeText(window.location.href);
        });
      return;
    }

    void navigator.clipboard.writeText(window.location.href);
    toast.success("Link copied to clipboard");
  };

  const handleContact = () => {
    if (feedbackSectionRef.current) {
      feedbackSectionRef.current.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      return;
    }

    router.push("#feedback");
  };

  const creatorLabel =
    workspace.creator && workspace.creator.trim().length > 0
      ? workspace.creator.trim()
      : null;

  const heroDescription =
    workspace.description ||
    workspace.projectDescription ||
    "This Buffalo builder is working in public. Follow along to offer feedback, share resources, and celebrate their progress.";

  const stageLabel =
    workspace.stage && workspace.stage.length
      ? workspace.stage.charAt(0).toUpperCase() + workspace.stage.slice(1)
      : null;

  const isBuffaloAffiliated = Boolean(
    workspace.buffaloAffiliated || workspace.location === "buffalo",
  );

  const locationLabel =
    workspace.location === "buffalo"
      ? "Buffalo, NY"
      : workspace.location === "remote"
        ? "Remote"
        : workspace.location === "hybrid"
          ? "Hybrid"
          : null;

  const hasAnyCanvasContent = canvasSections.some(
    (section) => section.content.length > 0,
  );

  const externalLinks = useMemo(() => {
    const links: Array<{ label: string; url: string; aria: string }> = [];
    const embeds = workspace.embeds ?? {};

    if (typeof embeds.website === "string" && embeds.website.trim()) {
      links.push({
        label: "Website",
        url: embeds.website.trim(),
        aria: "Open project website",
      });
    }
    if (embeds.github?.repoUrl && embeds.github.repoUrl.trim()) {
      links.push({
        label: "GitHub",
        url: embeds.github.repoUrl.trim(),
        aria: "Open GitHub repository",
      });
    }
    if (typeof embeds.demo === "string" && embeds.demo.trim()) {
      links.push({
        label: "Demo",
        url: embeds.demo.trim(),
        aria: "Open live demo",
      });
    }
    if (typeof embeds.pitch === "string" && embeds.pitch.trim()) {
      links.push({
        label: "Pitch",
        url: embeds.pitch.trim(),
        aria: "Open pitch deck",
      });
    }
    if (embeds.figma?.url && embeds.figma.url.trim()) {
      links.push({
        label: "Figma",
        url: embeds.figma.url.trim(),
        aria: "Open Figma file",
      });
    }
    if (embeds.youtube?.url && embeds.youtube.url.trim()) {
      links.push({
        label: "YouTube",
        url: embeds.youtube.url.trim(),
        aria: "Open YouTube video",
      });
    }

    return links;
  }, [workspace.embeds]);

  const handleOpenExternal = (url: string) => {
    try {
      const safeUrl = new URL(url);
      window.open(safeUrl.toString(), "_blank", "noopener,noreferrer");
    } catch {
      toast.error("Invalid external link");
    }
  };

  const handleCopySummary = async () => {
    try {
      const safe = toPublicProjectFields(workspace);
      const pretty = JSON.stringify(safe, null, 2);
      await navigator.clipboard.writeText(pretty);
      toast.success("Project summary copied to clipboard");
    } catch {
      toast.error("Could not copy summary");
    }
  };

  const renderEvidencePreview = (document: ProjectDocument) => {
    const previewUrl = document.previewUrl || document.storagePath;
    const openDocument = () => {
      if (document.storagePath) {
        window.open(document.storagePath, "_blank", "noopener,noreferrer");
      }
    };

    if (document.type === "image" && previewUrl) {
      return (
        <button
          key={document.id}
          type="button"
          className="group relative flex w-full overflow-hidden rounded-2xl border border-white/10"
          onClick={openDocument}
        >
          <div className="relative h-48 w-full">
            <Image
              alt={document.name}
              src={previewUrl}
              fill
              className="object-cover transition-transform duration-300 group-hover:scale-105"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              priority={false}
            />
          </div>
        </button>
      );
    }

    if (document.type === "video" && previewUrl) {
      return (
        <div
          key={document.id}
          className="relative overflow-hidden rounded-2xl border border-white/10"
        >
          <video
            controls
            preload="metadata"
            className="h-48 w-full rounded-2xl bg-black object-cover"
            src={previewUrl}
          />
        </div>
      );
    }

    return (
      <button
        key={document.id}
        type="button"
        className="flex w-full items-center justify-between rounded-2xl border border-dashed border-white/15 bg-white/[0.03] px-4 py-3 text-left text-sm text-muted-foreground transition hover:border-primary/60 hover:text-foreground"
        onClick={openDocument}
      >
        <span className="flex items-center gap-3">
          {document.type === "pdf" ? (
            <FileText className="h-4 w-4" />
          ) : document.type === "image" ? (
            <ImageIcon className="h-4 w-4" />
          ) : (
            <Circle className="h-4 w-4 text-primary" />
          )}
          <span className="truncate">{document.name}</span>
        </span>
        <Share2 className="h-4 w-4" />
      </button>
    );
  };

  const structuredData = useMemo(() => {
    const schema: Record<string, unknown> = {
      "@context": "https://schema.org",
      "@type": "CreativeWork",
      name: workspace.projectName || "Buffalo Project",
      description: heroDescription,
      url: projectUrl,
      image: ogImageUrl,
      inLanguage: "en-US",
      dateCreated: workspace.createdAt,
      dateModified: workspace.lastModified,
      isAccessibleForFree: true,
      publisher: {
        "@type": "Organization",
        name: "Buffalo Projects",
        url: baseUrl,
        logo: `${baseUrl}/android-chrome-512x512.png`,
      },
    };

    if (workspace.tags?.length) {
      schema["keywords"] = workspace.tags.join(", ");
    }

    if (isBuffaloAffiliated) {
      schema["audience"] = {
        "@type": "Audience",
        audienceType: "Buffalo affiliated builders",
      };
    }

    if (workspace.stage) {
      schema["creativeWorkStatus"] = workspace.stage;
    }

    if (workspace.description || workspace.projectDescription) {
      schema["about"] =
        workspace.description || workspace.projectDescription || "";
    }

    const evidenceCount = workspace.documents?.length ?? 0;
    if (evidenceCount > 0) {
      schema["associatedMedia"] = (workspace.documents ?? [])
        .slice(0, 5)
        .map((document) => ({
          "@type": "MediaObject",
          name: document.name,
          encodingFormat: document.type,
          contentUrl: document.storagePath ?? document.previewUrl,
        }));
    }

    return JSON.stringify(schema);
  }, [
    baseUrl,
    heroDescription,
    isBuffaloAffiliated,
    ogImageUrl,
    projectUrl,
    workspace.description,
    workspace.documents,
    workspace.projectDescription,
    workspace.projectName,
    workspace.stage,
    workspace.tags,
    workspace.createdAt,
    workspace.lastModified,
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: structuredData }}
      />
      <div className="min-h-screen bg-background text-foreground">
        <section className="relative overflow-hidden border-b border-white/10 bg-gradient-to-b from-primary/10 via-transparent to-background">
          <div
            className="pointer-events-none absolute inset-0 bg-hero-grid opacity-60"
            aria-hidden
          />
          <div className="pointer-events-none absolute left-1/2 top-[15%] h-72 w-72 -translate-x-1/2 rounded-full bg-primary/35 blur-[150px]" />

          <div className="relative mx-auto flex max-w-6xl flex-col gap-8 px-4 py-16 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button
                variant="ghost"
                size="sm"
                className="w-fit rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => {
                  router.back();
                }}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>{formattedLastUpdated}</span>
                <span>{workspace.viewCount ?? 0} views</span>
                <span>{workspace.likeCount ?? 0} appreciations</span>
              </div>
            </div>

            <div className="space-y-6 rounded-3xl border border-white/10 bg-white/[0.05] px-6 py-10 backdrop-blur-xl sm:px-10">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="secondary"
                  className="rounded-full border-white/20 text-xs uppercase tracking-[0.24em]"
                >
                  Public workspace
                </Badge>
                {stageLabel ? (
                  <Badge className="gap-1 rounded-full bg-primary/90 text-xs text-primary-foreground">
                    <Circle className="h-3 w-3 fill-current" />
                    {stageLabel}
                  </Badge>
                ) : null}
                {isBuffaloAffiliated ? (
                  <Badge className="gap-1 rounded-full bg-white/10 text-xs uppercase tracking-[0.24em]">
                    🦬 Buffalo affiliated
                  </Badge>
                ) : null}
                {workspace.location ? (
                  <Badge
                    variant="secondary"
                    className="gap-1 rounded-full border-white/20 text-xs"
                  >
                    <MapPin className="h-3 w-3" />
                    {locationLabel ?? workspace.location}
                  </Badge>
                ) : null}
              </div>

              {/* Stage Progress Timeline */}
              {workspace.stage && (
                <div className="py-6">
                  <StageProgressBar
                    currentStage={workspace.stage}
                    size="lg"
                    showLabels={true}
                    className="max-w-4xl"
                  />
                </div>
              )}

              <div className="space-y-4">
                <h1 className="font-display text-4xl text-foreground sm:text-5xl">
                  {workspace.projectName || "Untitled project"}
                </h1>
                <p className="max-w-3xl text-sm text-muted-foreground sm:text-base">
                  {heroDescription}
                </p>
                {workspace.tags?.length ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {workspace.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-3 py-1"
                      >
                        <TagIcon className="h-3 w-3" />#{tag}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  size="sm"
                  className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                  onClick={handleShare}
                >
                  <Share2 className="mr-2 h-4 w-4" />
                  Share project
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                  onClick={handleContact}
                >
                  <MessageCircle className="mr-2 h-4 w-4" />
                  Contact builder
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                  onClick={() => {
                    void handleCopySummary();
                  }}
                  aria-label="Copy safe project summary"
                >
                  <BookOpen className="mr-2 h-4 w-4" />
                  Copy summary
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                >
                  <MessageCircle className="mr-2 h-4 w-4" />
                  Request intro
                </Button>
                {externalLinks.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {externalLinks.slice(0, 4).map((link) => (
                      <Button
                        key={link.label}
                        size="sm"
                        variant="secondary"
                        className="rounded-full px-3 text-xs"
                        onClick={() => handleOpenExternal(link.url)}
                        aria-label={link.aria}
                      >
                        <ExternalLink className="mr-2 h-3 w-3" />
                        {link.label}
                      </Button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {stats.map(({ icon: Icon, label, value }) => (
                  <Card
                    key={label}
                    variant="default"
                    className="rounded-2xl border-white/10 bg-white/5"
                  >
                    <CardContent className="flex items-center gap-3 px-4 py-4">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-primary">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
                          {label}
                        </p>
                        <p className="text-lg font-semibold text-foreground">
                          {value}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {creatorLabel ? (
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Users className="h-4 w-4" />
                  <span>Created by</span>
                  {creatorLabel.startsWith("http") ? (
                    <Button
                      variant="ghost"
                      className="p-0 text-xs uppercase tracking-[0.24em]"
                      onClick={() => {
                        window.open(
                          creatorLabel,
                          "_blank",
                          "noopener,noreferrer",
                        );
                      }}
                    >
                      View profile
                    </Button>
                  ) : (
                    <span className="font-medium text-foreground">
                      {creatorLabel}
                    </span>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </section>

        <section className="border-b border-white/10">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)] lg:px-8">
            <div className="space-y-6">
              <Card
                variant="default"
                className="rounded-3xl border-white/10 bg-white/5"
              >
                <CardHeader>
                  <CardTitle className="text-lg font-semibold text-foreground">
                    Business model snapshot
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {hasAnyCanvasContent ? (
                    <div className="grid gap-6 md:grid-cols-2">
                      {canvasSections.map((section) => (
                        <div
                          key={section.id}
                          className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4"
                        >
                          <div>
                            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
                              {section.title}
                            </p>
                            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-foreground/80">
                              {section.content.length > 0
                                ? section.content
                                : "The team hasn’t published this block yet."}
                            </p>
                          </div>

                          {section.evidence.length > 0 ? (
                            <div className="space-y-2">
                              <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
                                Linked evidence
                              </p>
                              <div className="space-y-3">
                                {section.evidence.map((document) =>
                                  renderEvidencePreview(document),
                                )}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      This workspace hasn&apos;t shared their Business Model
                      Canvas yet. Check back soon or encourage the builder to
                      publish it.
                    </p>
                  )}
                </CardContent>
              </Card>

              {workspace.updates?.length ? (
                <Card
                  variant="default"
                  className="rounded-3xl border-white/10 bg-white/5"
                >
                  <CardHeader>
                    <CardTitle className="text-lg font-semibold text-foreground">
                      Updates
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {workspace.updates.map((update: ProjectUpdate) => (
                      <div
                        key={update.id}
                        className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"
                      >
                        <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="uppercase tracking-[0.28em]">
                            {update.kind}
                          </span>
                          <span>•</span>
                          <span>
                            {typeof update.createdAt === "string" &&
                            update.createdAt.length > 0
                              ? (() => {
                                  const createdAtDate = new Date(
                                    update.createdAt,
                                  );
                                  return Number.isNaN(createdAtDate.getTime())
                                    ? "—"
                                    : `${formatDistanceToNow(createdAtDate)} ago`;
                                })()
                              : "—"}
                          </span>
                        </div>
                        <p className="whitespace-pre-line text-sm text-foreground/80">
                          {update.body}
                        </p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ) : null}
            </div>

            <div className="space-y-6">
              <Card
                variant="default"
                className="rounded-3xl border-white/10 bg-white/5"
              >
                <CardHeader>
                  <CardTitle className="text-lg font-semibold text-foreground">
                    Evidence library
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {(workspace.documents?.length ?? 0) === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Evidence is copy-protected by default. Ask for a mentor
                      intro to request access.
                    </p>
                  ) : (
                    <>
                      {workspace.documents?.map((document) =>
                        renderEvidencePreview(document),
                      )}
                      {unlinkedDocuments.length > 0 ? (
                        <div className="space-y-2">
                          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
                            Not yet linked
                          </p>
                          <div className="space-y-2">
                            {unlinkedDocuments.map((document) => (
                              <button
                                key={document.id}
                                type="button"
                                className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-left text-sm text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
                                onClick={() => {
                                  if (document.storagePath) {
                                    window.open(
                                      document.storagePath,
                                      "_blank",
                                      "noopener,noreferrer",
                                    );
                                  }
                                }}
                              >
                                <span className="flex items-center gap-3">
                                  {document.type === "image" ? (
                                    <ImageIcon className="h-4 w-4" />
                                  ) : document.type === "video" ? (
                                    <VideoIcon className="h-4 w-4" />
                                  ) : (
                                    <FileText className="h-4 w-4" />
                                  )}
                                  {document.name}
                                </span>
                                <Share2 className="h-4 w-4" />
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </>
                  )}
                </CardContent>
              </Card>

              <Card
                variant="default"
                className="rounded-3xl border-white/10 bg-white/5"
              >
                <CardHeader>
                  <CardTitle className="text-lg font-semibold text-foreground">
                    Publish gate status
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    <span>One-liner complete</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    <span>Featured evidence published</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    <span>Ask ready for mentors</span>
                  </div>
                </CardContent>
              </Card>

              <Card
                variant="default"
                className="rounded-3xl border-white/10 bg-white/5"
              >
                <CardHeader>
                  <CardTitle className="text-lg font-semibold text-foreground">
                    Team
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-muted-foreground">
                  {workspace.teamMembers?.length ? (
                    workspace.teamMembers.map((member) => (
                      <div
                        key={member.name}
                        className="rounded-xl border border-white/10 px-3 py-2"
                      >
                        <p className="font-medium text-foreground">
                          {member.name}
                        </p>
                        <p>{member.role}</p>
                        {member.linkedin ? (
                          <Button
                            variant="ghost"
                            className="p-0 text-xs uppercase tracking-[0.24em]"
                            onClick={() => {
                              window.open(
                                member.linkedin ?? "",
                                "_blank",
                                "noopener,noreferrer",
                              );
                            }}
                          >
                            LinkedIn
                          </Button>
                        ) : null}
                      </div>
                    ))
                  ) : (
                    <p>No team members listed yet.</p>
                  )}
                </CardContent>
              </Card>

              <Card
                variant="default"
                className="rounded-3xl border-white/10 bg-white/5"
              >
                <CardHeader>
                  <CardTitle className="text-lg font-semibold text-foreground">
                    Resources
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-muted-foreground">
                  <button
                    type="button"
                    className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-left transition hover:border-primary/50 hover:text-foreground"
                    onClick={() => {
                      router.push("/resources");
                    }}
                  >
                    <span className="flex items-center gap-3">
                      <BookOpen className="h-4 w-4" />
                      Buffalo resources
                    </span>
                    <ArrowLeft className="h-4 w-4 rotate-180" />
                  </button>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        <section
          ref={feedbackSectionRef}
          id="feedback"
          className="border-t border-white/5 bg-white/[0.03]"
        >
          <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
                  Community feedback
                </p>
                <h2 className="font-display text-2xl text-foreground sm:text-3xl">
                  Comment on this build
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <Badge
                  variant="secondary"
                  className="rounded-full border-white/10 text-xs uppercase tracking-[0.24em]"
                >
                  {commentCount} comments
                </Badge>
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-full px-4 text-xs uppercase tracking-[0.24em] text-muted-foreground hover:text-foreground"
                  onClick={() => {
                    router.push("/mentor");
                  }}
                >
                  Become a mentor
                </Button>
              </div>
            </div>

            <div className="mt-8">
              <CommentThread
                projectId={workspace.code}
                projectSlug={projectSlug}
                projectName={workspace.projectName}
                currentUserId={currentUserId}
                isOwner={
                  currentUserId != null && currentUserId === workspaceOwnerId
                }
                ownerProfile={{
                  ...(workspaceOwnerId ? { id: workspaceOwnerId } : {}),
                  ...(ownerDisplayName
                    ? { displayName: ownerDisplayName }
                    : {}),
                }}
                onRequireAuth={handleRequireAuth}
                onCountChange={setCommentCount}
              />
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
