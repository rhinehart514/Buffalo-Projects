import { formatDistanceToNow } from "date-fns";
import { ArrowLeft, Share2, Sparkles, FileText, BookOpen } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { firebaseDatabase } from "@/services/firebaseDatabase";
import localWorkspaceService from "@/services/localWorkspaceService";
import type { Workspace } from "@/types";

export default function PublicProjectDetail() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPrivate, setIsPrivate] = useState(false);

  useEffect(() => {
    const loadProject = async () => {
      if (!code) {
        setLoading(false);
        return;
      }

      try {
        let result = await firebaseDatabase.getWorkspace(code);

        if (!result) {
          result = localWorkspaceService.getWorkspace(code);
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
          await firebaseDatabase.incrementViewCount(code);
        }
      } catch (error) {
        console.error(error);
        toast.error("Unable to load this project right now.");
      } finally {
        setLoading(false);
      }
    };

    void loadProject();
  }, [code]);

  const filledCanvas = useMemo(() => {
    if (!workspace) {
      return [];
    }
    return Object.entries(workspace.bmcData).filter(
      ([, content]) => content?.trim().length,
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
              void navigate("/projects");
            }}
            className="rounded-full px-4 text-sm"
          >
            Back to community projects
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
              void navigate("/projects");
            }}
            className="rounded-full px-4 text-sm"
          >
            Explore other projects
          </Button>
        </div>
      </div>
    );
  }

  const lastUpdated = workspace.lastModified
    ? formatDistanceToNow(new Date(workspace.lastModified), { addSuffix: true })
    : "Recently";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="bg-gradient-to-b from-primary/10 via-transparent to-background">
        <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-16 sm:px-6 lg:px-8">
          <Button
            variant="ghost"
            size="sm"
            className="w-fit rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => {
              void navigate(-1);
            }}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className="rounded-full border-white/20 text-xs"
              >
                Public Workspace
              </Badge>
              {workspace.classCode && (
                <Badge
                  variant="outline"
                  className="rounded-full border-white/20 text-xs text-muted-foreground"
                >
                  Class: {workspace.classCode}
                </Badge>
              )}
              <Badge
                variant="outline"
                className="rounded-full border-white/20 text-xs text-muted-foreground"
              >
                Updated {lastUpdated}
              </Badge>
            </div>
            <h1 className="font-display text-4xl text-foreground sm:text-5xl">
              {workspace.projectName || "Untitled project"}
            </h1>
            <p className="max-w-3xl text-sm text-muted-foreground sm:text-base">
              {workspace.description ||
                workspace.projectDescription ||
                "This Buffalo project is building in public. Follow along to learn from their pivots, customer interviews, and MVP experiments."}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                size="sm"
                className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                onClick={() => {
                  void navigator
                    .share?.({
                      title: workspace.projectName,
                      url: window.location.href,
                    })
                    ?.catch(() =>
                      navigator.clipboard.writeText(window.location.href),
                    );
                }}
              >
                <Share2 className="mr-2 h-4 w-4" />
                Share
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="rounded-full px-4 text-xs uppercase tracking-[0.24em] text-muted-foreground hover:text-foreground"
                onClick={() => {
                  void navigate("/projects");
                }}
              >
                Browse community
              </Button>
            </div>
          </div>
        </div>
      </div>

      <main className="mx-auto flex max-w-5xl flex-col gap-10 px-4 py-12 sm:px-6 lg:px-8">
        <section className="grid gap-4 sm:grid-cols-3">
          <Card variant="light" className="border-white/10 bg-white/5">
            <CardContent className="space-y-2 py-6">
              <Sparkles className="h-5 w-5 text-primary" />
              <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                Canvas coverage
              </p>
              <p className="font-display text-2xl text-foreground">
                {filledCanvas.length} / 9
              </p>
            </CardContent>
          </Card>
          <Card variant="light" className="border-white/10 bg-white/5">
            <CardContent className="space-y-2 py-6">
              <BookOpen className="h-5 w-5 text-primary" />
              <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                Journal entries
              </p>
              <p className="font-display text-2xl text-foreground">
                {workspace.journal?.length ?? 0}
              </p>
            </CardContent>
          </Card>
          <Card variant="light" className="border-white/10 bg-white/5">
            <CardContent className="space-y-2 py-6">
              <FileText className="h-5 w-5 text-primary" />
              <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                Pivots logged
              </p>
              <p className="font-display text-2xl text-foreground">
                {workspace.pivots?.length ?? 0}
              </p>
            </CardContent>
          </Card>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-2xl text-foreground">
            Business Model Canvas
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {filledCanvas.length === 0 ? (
              <Card variant="light" className="border-white/10 bg-white/5">
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  Canvas sections will appear here once the team begins
                  documenting their strategy.
                </CardContent>
              </Card>
            ) : (
              filledCanvas.map(([key, content]) => (
                <Card
                  key={key}
                  variant="light"
                  className="border-white/10 bg-white/5"
                >
                  <CardHeader>
                    <CardTitle className="text-sm uppercase tracking-[0.18em] text-muted-foreground">
                      {key
                        .replace(/([A-Z])/g, " $1")
                        .replace(/^./, (char) => char.toUpperCase())}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                      {content}
                    </p>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </section>

        {workspace.journal && workspace.journal.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-2xl text-foreground">
              Latest journal notes
            </h2>
            <div className="space-y-3">
              {workspace.journal
                .slice(-3)
                .reverse()
                .map((entry) => (
                  <Card
                    key={entry.id}
                    variant="light"
                    className="border-white/10 bg-white/5"
                  >
                    <CardContent className="space-y-2 py-5">
                      <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
                        {formatDistanceToNow(new Date(entry.timestamp), {
                          addSuffix: true,
                        })}
                      </p>
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                        {entry.content}
                      </p>
                    </CardContent>
                  </Card>
                ))}
            </div>
          </section>
        )}

        {workspace.pivots && workspace.pivots.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-2xl text-foreground">
              Pivot timeline
            </h2>
            <div className="space-y-3">
              {workspace.pivots
                .slice(-3)
                .reverse()
                .map((pivot) => (
                  <Card
                    key={pivot.id}
                    variant="light"
                    className="border-white/10 bg-white/5"
                  >
                    <CardContent className="space-y-2 py-5">
                      <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
                        {formatDistanceToNow(new Date(pivot.date), {
                          addSuffix: true,
                        })}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {pivot.fields.length} field
                        {pivot.fields.length === 1 ? "" : "s"} shifted —{" "}
                        {pivot.magnitude} pivot
                      </p>
                    </CardContent>
                  </Card>
                ))}
            </div>
          </section>
        )}

        {workspace.documents && workspace.documents.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-2xl text-foreground">
              Shared documents
            </h2>
            <div className="space-y-3">
              {workspace.documents.map((document) => (
                <Card
                  key={document.id}
                  variant="light"
                  className="border-white/10 bg-white/5"
                >
                  <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-medium text-foreground">
                        {document.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Uploaded{" "}
                        {new Date(document.uploadedAt).toLocaleDateString()}
                      </p>
                    </div>
                    {document.storagePath ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="rounded-full px-3 text-xs"
                        onClick={() =>
                          window.open(document.storagePath, "_blank")
                        }
                      >
                        View
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Sync with an account to share files publicly.
                      </span>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
