"use client";

import { formatDistanceToNow } from "date-fns";
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  FileText,
  Share2,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { firebaseDatabase } from "@/services/firebaseDatabase";
import { localWorkspaceService } from "@/services/localWorkspaceService";
import type { ProjectUpdate, Workspace } from "@/types";

interface PublicProjectDetailScreenProps {
  slug: string;
}

export function PublicProjectDetailScreen({
  slug,
}: PublicProjectDetailScreenProps) {
  const router = useRouter();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPrivate, setIsPrivate] = useState(false);

  useEffect(() => {
    const loadProject = async () => {
      if (!slug) {
        setLoading(false);
        return;
      }

      try {
        let result = await firebaseDatabase.getWorkspace(slug);

        if (!result) {
          result = localWorkspaceService.getWorkspace(slug);
        }

        if (!result) {
          setWorkspace(null);
          setIsPrivate(false);
        } else if (!result.isPublic) {
          setWorkspace(result);
          setIsPrivate(true);
        } else {
          setWorkspace(result);
          setIsPrivate(false);
          await firebaseDatabase.incrementViewCount(slug);
        }
      } catch (error) {
        console.error(error);
        toast.error("Unable to load this project right now.");
      } finally {
        setLoading(false);
      }
    };

    void loadProject();
  }, [slug]);

  const filledCanvas = useMemo(() => {
    if (!workspace) {
      return [];
    }
    return Object.entries(workspace.bmcData).filter(
      ([, content]) => content?.trim().length
    );
  }, [workspace]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <p className="text-sm text-muted-foreground">Loading project…</p>
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <div className="space-y-4 text-center">
          <h2 className="font-display text-2xl">Project not found</h2>
          <p className="text-sm text-muted-foreground">
            This workspace isn&apos;t public yet. Double-check the link or ask
            the project owner to share again.
          </p>
          <Button
            onClick={() => {
              router.push("/projects");
            }}
            className="rounded-full px-4 text-sm"
          >
            Back to Explore
          </Button>
        </div>
      </div>
    );
  }

  if (isPrivate) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <div className="space-y-4 text-center">
          <h2 className="font-display text-2xl">This workspace is private</h2>
          <p className="text-sm text-muted-foreground">
            {workspace.projectName} has restricted access right now. Ask the
            team to toggle public sharing.
          </p>
          <Button
            onClick={() => {
              router.push("/projects");
            }}
            className="rounded-full px-4 text-sm"
          >
            Explore other projects
          </Button>
        </div>
      </div>
    );
  }

  const formattedDate = workspace.lastModified
    ? new Date(workspace.lastModified).toLocaleDateString()
    : "—";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <section className="relative overflow-hidden border-b border-white/10 bg-gradient-to-b from-primary/10 via-transparent to-background">
        <div
          className="pointer-events-none absolute inset-0 bg-hero-grid opacity-60"
          aria-hidden
        />
        <div className="pointer-events-none absolute left-1/2 top-[15%] h-72 w-72 -translate-x-1/2 rounded-full bg-primary/35 blur-[150px]" />

        <div className="relative mx-auto flex max-w-6xl flex-col gap-6 px-4 py-16 sm:px-6 lg:px-8">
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
              <span>Updated {formattedDate}</span>
              <span>{workspace.viewCount ?? 0} views</span>
              <span>{workspace.likeCount ?? 0} appreciations</span>
            </div>
          </div>

          <div className="space-y-4 rounded-3xl border border-white/10 bg-white/[0.05] px-6 py-8 backdrop-blur-xl sm:px-10">
            <Badge variant="outline" className="rounded-full border-white/20 text-xs">
              Public workspace
            </Badge>
            <h1 className="font-display text-4xl text-foreground sm:text-5xl">
              {workspace.projectName || "Untitled project"}
            </h1>
            <p className="max-w-3xl text-sm text-muted-foreground sm:text-base">
              {workspace.description ||
                workspace.projectDescription ||
                "This Buffalo project is building in public. Follow along to learn from their pivots, customer interviews, and MVP experiments."}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {workspace.stage && (
                <Badge
                  variant="secondary"
                  className="rounded-full bg-white/10 text-xs text-muted-foreground"
                >
                  Stage: {workspace.stage}
                </Badge>
              )}
              {workspace.tags?.map((tag) => (
                <Badge
                  key={tag}
                  variant="outline"
                  className="rounded-full border-white/20 text-xs text-muted-foreground"
                >
                  #{tag}
                </Badge>
              ))}
              {workspace.location && (
                <Badge
                  variant="outline"
                  className="rounded-full border-white/20 text-xs text-muted-foreground"
                >
                  {workspace.location === "buffalo"
                    ? "Buffalo, NY"
                    : workspace.location}
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                size="sm"
                className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                onClick={() => {
                  if (navigator.share) {
                    void navigator
                      .share({
                        title: workspace.projectName,
                        url: window.location.href,
                      })
                      .catch(() => {
                        void navigator.clipboard.writeText(window.location.href);
                      });
                  } else {
                    void navigator.clipboard.writeText(window.location.href);
                    toast.success("Link copied to clipboard");
                  }
                }}
              >
                <Share2 className="mr-2 h-4 w-4" />
                Share
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
              >
                <Sparkles className="mr-2 h-4 w-4" />
                Request intro
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-white/10">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 sm:grid-cols-3 sm:px-6 lg:px-8">
          <div className="space-y-4 sm:col-span-2">
            <Card variant="light" className="rounded-3xl border-white/10 bg-white/5">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-foreground">
                  Problem → Solution → Audience
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm leading-relaxed text-muted-foreground">
                {filledCanvas.length > 0 ? (
                  filledCanvas.map(([key, content]) => (
                    <div key={key}>
                      <h3 className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                        {key.replace(/([A-Z])/g, " $1")}
                      </h3>
                      <p className="whitespace-pre-line text-foreground/80">{content}</p>
                    </div>
                  ))
                ) : (
                  <p>
                    This team hasn&apos;t published their Problem → Solution narrative yet.
                    Encourage them to add a one-liner, problem framing, and ideal audience.
                  </p>
                )}
              </CardContent>
            </Card>

            {workspace.updates?.length ? (
              <Card variant="light" className="rounded-3xl border-white/10 bg-white/5">
                <CardHeader>
                  <CardTitle className="text-lg font-semibold text-foreground">
                    Updates
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {workspace.updates?.map((update: ProjectUpdate) => (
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
                          {typeof update.createdAt === "string" && update.createdAt.length > 0
                            ? (() => {
                                const createdAtDate = new Date(update.createdAt);
                                return Number.isNaN(createdAtDate.getTime())
                                  ? "—"
                                  : `${formatDistanceToNow(createdAtDate)} ago`;
                              })()
                            : "—"}
                        </span>
                      </div>
                      <p className="text-sm text-foreground/80 whitespace-pre-line">
                        {update.body}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ) : null}
          </div>

          <div className="space-y-4">
            <Card variant="light" className="rounded-3xl border-white/10 bg-white/5">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-foreground">
                  Featured evidence
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {workspace.documents?.slice(0, 3).map((document) => (
                  <button
                    key={document.id}
                    type="button"
                    className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-left text-sm text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
                    onClick={() => {
                      if (document.storagePath) {
                        window.open(document.storagePath, "_blank");
                      }
                    }}
                  >
                    <span className="flex items-center gap-3">
                      <FileText className="h-4 w-4" />
                      {document.name}
                    </span>
                    <ExternalLink className="h-4 w-4" />
                  </button>
                ))}
                {workspace.documents?.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Evidence is copy-protected by default. Ask for a mentor intro to request access.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card variant="light" className="rounded-3xl border-white/10 bg-white/5">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-foreground">
                  Publish gate status
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span>One-liner complete</span>
                </div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span>Featured evidence published</span>
                </div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span>Ask ready for mentors</span>
                </div>
              </CardContent>
            </Card>

            <Card variant="light" className="rounded-3xl border-white/10 bg-white/5">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-foreground">
                  Team
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                {workspace.teamMembers?.length ? (
                  workspace.teamMembers.map((member) => (
                    <div key={member.name} className="rounded-xl border border-white/10 px-3 py-2">
                      <p className="font-medium text-foreground">{member.name}</p>
                      <p>{member.role}</p>
                      {member.linkedin && (
                        <Button
                          variant="link"
                          className="p-0 text-xs uppercase tracking-[0.24em]"
                          onClick={() => {
                            window.open(member.linkedin ?? "", "_blank");
                          }}
                        >
                          LinkedIn
                        </Button>
                      )}
                    </div>
                  ))
                ) : (
                  <p>No team members listed yet.</p>
                )}
              </CardContent>
            </Card>

            <Card variant="light" className="rounded-3xl border-white/10 bg-white/5">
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
    </div>
  );
}
