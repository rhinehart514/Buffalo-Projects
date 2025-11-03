"use client";

import { formatDistanceToNow } from "date-fns";
import { CheckCircle, Copy, ExternalLink, Info, Loader2, ShieldCheck, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useWorkspaceStore } from "@/stores/workspaceStore";

interface WorkspaceSharePanelProps {
  onNavigateToCanvas?: () => void;
  onSaved?: (timestamp?: string | null) => void;
}

export function WorkspaceSharePanel({ onNavigateToCanvas, onSaved }: WorkspaceSharePanelProps) {
  const currentWorkspace = useWorkspaceStore((state) => state.currentWorkspace);
  const updateWorkspace = useWorkspaceStore((state) => state.updateWorkspace);
  const saveWorkspace = useWorkspaceStore((state) => state.saveWorkspace);
  const publishWorkspace = useWorkspaceStore((state) => state.publishWorkspace);
  const unpublishWorkspace = useWorkspaceStore((state) => state.unpublishWorkspace);

  const [externalLink, setExternalLink] = useState(currentWorkspace?.publicLink ?? "");
  const [linkSaving, setLinkSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [unpublishing, setUnpublishing] = useState(false);
  const [copiedPublic, setCopiedPublic] = useState(false);
  const [copiedStudio, setCopiedStudio] = useState(false);

  useEffect(() => {
    setExternalLink(currentWorkspace?.publicLink ?? "");
  }, [currentWorkspace?.publicLink]);

  const projectName = currentWorkspace?.projectName?.trim() ?? "";
  const projectDescription = currentWorkspace?.projectDescription?.trim() ?? "";
  const bmcData = currentWorkspace?.bmcData ?? {
    valuePropositions: "",
    customerSegments: "",
    channels: "",
  };

  const requirements = useMemo(() => {
    const oneLiner = projectDescription || currentWorkspace?.description?.trim() || "";
    const problem = (bmcData.customerSegments ?? "").trim();
    const solution = (bmcData.valuePropositions ?? "").trim();
    const audience = (bmcData.channels ?? "").trim();

    return [
      {
        id: "title",
        label: "Title set",
        met: projectName.length >= 3,
        helper: "Add a descriptive project name.",
      },
      {
        id: "one-liner",
        label: "One-liner captured",
        met: oneLiner.length >= 10,
        helper: "Write a short summary in the project description field.",
      },
      {
        id: "problem",
        label: "Problem described",
        met: problem.length >= 20,
        helper: "Outline the problem inside Customer Segments.",
      },
      {
        id: "solution",
        label: "Solution outlined",
        met: solution.length >= 20,
        helper: "Capture how you solve it in Value Propositions.",
      },
      {
        id: "audience",
        label: "Audience defined",
        met: audience.length >= 10,
        helper: "List channels you will use to reach your audience.",
      },
    ];
  }, [
    projectName,
    projectDescription,
    bmcData.channels,
    bmcData.customerSegments,
    bmcData.valuePropositions,
    currentWorkspace?.description,
  ]);

  const completedRequirements = requirements.filter((item) => item.met).length;
  const readyToPublish = completedRequirements === requirements.length;
  const publishProgress = Math.round((completedRequirements / requirements.length) * 100);

  if (!currentWorkspace) {
    return null;
  }

  const isPublic = Boolean(currentWorkspace.isPublic);
  const slug = currentWorkspace.slug ?? "";
  const publishedAt = currentWorkspace.publishedAt ?? null;

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  const publicUrl = slug ? `${baseUrl ? `${baseUrl}/p/${slug}` : `/p/${slug}`}` : "";
  const studioUrl = `${baseUrl ? `${baseUrl}/project/${currentWorkspace.code}` : `/project/${currentWorkspace.code}`}`;

  const publishedAtLabel = publishedAt
    ? formatDistanceToNow(new Date(publishedAt), { addSuffix: true })
    : null;

  const handlePublish = async () => {
    if (!readyToPublish) {
      toast.warning("Complete the publish checklist before publishing.");
      return;
    }

    setPublishing(true);
    try {
      const updated = await publishWorkspace(currentWorkspace.code);
      onSaved?.(updated.publishedAt ?? updated.lastModified ?? null);
      toast.success("Project published. It's now listed in the public directory.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to publish project.";
      toast.error(message);
    } finally {
      setPublishing(false);
    }
  };

  const handleUnpublish = async () => {
    if (!isPublic) {
      return;
    }

    setUnpublishing(true);
    try {
      const updated = await unpublishWorkspace(currentWorkspace.code);
      onSaved?.(updated.lastModified ?? null);
      toast.success("Project unpublished. It is no longer publicly visible.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to unpublish project.";
      toast.error(message);
    } finally {
      setUnpublishing(false);
    }
  };

  const handleCopyPublicUrl = () => {
    if (!publicUrl) {
      return;
    }
    void navigator.clipboard.writeText(publicUrl);
    setCopiedPublic(true);
    setTimeout(() => setCopiedPublic(false), 2000);
    toast.success("Public URL copied to clipboard.");
  };

  const handleCopyStudioUrl = () => {
    void navigator.clipboard.writeText(studioUrl);
    setCopiedStudio(true);
    setTimeout(() => setCopiedStudio(false), 2000);
    toast.success("Editor link copied to clipboard.");
  };

  const handleExternalLinkSave = async () => {
    setLinkSaving(true);
    try {
      const trimmed = externalLink.trim();
      updateWorkspace({ publicLink: trimmed.length > 0 ? trimmed : undefined });
      await saveWorkspace();
      const latestTimestamp = useWorkspaceStore.getState().currentWorkspace?.lastModified ?? null;
      onSaved?.(latestTimestamp);
      toast.success("External link saved.");
    } catch (error) {
      console.error("Failed to save external link", error);
      toast.error("Could not save link right now.");
    } finally {
      setLinkSaving(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card variant="light" className="border-white/10 bg-white/5">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg text-foreground">Publish checklist</CardTitle>
            <Badge variant="outline" className="rounded-full border-white/20 text-xs text-muted-foreground">
              {completedRequirements}/{requirements.length}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-3">
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${publishProgress}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {readyToPublish
                ? "All requirements complete."
                : `${completedRequirements} of ${requirements.length} requirements complete.`}
            </p>
          </div>
          <div className="space-y-3">
            {requirements.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3"
              >
                {item.met ? (
                  <CheckCircle className="mt-1 h-5 w-5 text-emerald-400" />
                ) : (
                  <XCircle className="mt-1 h-5 w-5 text-orange-400" />
                )}
                <div>
                  <p className="text-sm font-medium text-foreground">{item.label}</p>
                  {!item.met ? (
                    <p className="text-xs text-muted-foreground">
                      {item.helper}{" "}
                      {onNavigateToCanvas ? (
                        <button
                          type="button"
                          onClick={onNavigateToCanvas}
                          className="font-semibold text-primary underline-offset-4 hover:underline"
                        >
                          Update canvas
                        </button>
                      ) : null}
                    </p>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          {readyToPublish ? (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-emerald-100">
              <ShieldCheck className="h-5 w-5" />
              <p className="text-sm">Ready to publish. Share your project with mentors and peers.</p>
            </div>
          ) : (
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription className="text-xs text-muted-foreground">
                Finish the remaining items before publishing. Your project stays private until then.
              </AlertDescription>
            </Alert>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              onClick={() => {
                void handlePublish();
              }}
              disabled={!readyToPublish || publishing}
              className="flex-1 rounded-full px-4 text-xs uppercase tracking-[0.24em]"
            >
              {publishing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Publishing…
                </>
              ) : (
                "Publish project"
              )}
            </Button>
            {isPublic ? (
              <Button
                variant="ghost"
                onClick={() => {
                  void handleUnpublish();
                }}
                disabled={unpublishing}
                className="rounded-full px-4 text-xs uppercase tracking-[0.24em] text-muted-foreground hover:text-foreground"
              >
                {unpublishing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Unpublishing…
                  </>
                ) : (
                  "Unpublish"
                )}
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card variant="light" className="border-white/10 bg-white/5">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg text-foreground">Share links</CardTitle>
            <Badge variant="outline" className="rounded-full border-white/20 text-xs text-muted-foreground">
              {isPublic ? "Published" : "Draft"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          {publishedAtLabel ? (
            <p className="text-xs text-muted-foreground">
              Published {publishedAtLabel}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Publish when you&rsquo;re ready. Only you can see this project right now.
            </p>
          )}

          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
              Public URL
            </Label>
            <div className="flex gap-2">
              <Input
                value={publicUrl || "Publish to generate a public link"}
                readOnly
                className="flex-1 cursor-text bg-white/5 text-sm text-muted-foreground"
              />
              <Button
                variant="outline"
                size="sm"
                disabled={!publicUrl}
                onClick={handleCopyPublicUrl}
                className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
              >
                {copiedPublic ? <CheckCircle className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              This is the link students and mentors will visit once the project is public.
            </p>
            {publicUrl ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  window.open(publicUrl, "_blank", "noopener,noreferrer");
                }}
                className="w-full rounded-full px-4 text-xs uppercase tracking-[0.24em]"
              >
                <ExternalLink className="mr-2 h-4 w-4" />
                View public page
              </Button>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
              Workspace URL
            </Label>
            <div className="flex gap-2">
              <Input value={studioUrl} readOnly className="flex-1 cursor-text bg-white/5 text-sm text-muted-foreground" />
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyStudioUrl}
                className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
              >
                {copiedStudio ? <CheckCircle className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Private editor link for you and collaborators.</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="external-link" className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
              External link (optional)
            </Label>
            <Input
              id="external-link"
              value={externalLink}
              onChange={(event) => setExternalLink(event.target.value)}
              placeholder="https://your-demo.com"
            />
            <p className="text-xs text-muted-foreground">
              Point interested mentors to a demo, GitHub repo, pitch deck, or landing page.
            </p>
            <div className="flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                disabled={linkSaving}
                onClick={() => {
                  void handleExternalLinkSave();
                }}
              >
                {linkSaving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving…
                  </>
                ) : (
                  "Save link"
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default WorkspaceSharePanel;
