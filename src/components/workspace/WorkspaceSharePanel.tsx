"use client";

import { formatDistanceToNow } from "date-fns";
import {
  CheckCircle,
  Copy,
  ExternalLink,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui-next";
import { Button } from "@/components/ui-next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui-next";
import { Input } from "@/components/ui-next";
import { cn } from "@/lib/utils";
import { useWorkspaceStore } from "@/stores/workspaceStore";

interface WorkspaceSharePanelProps {
  onNavigateToCanvas?: () => void;
  onSaved?: (timestamp?: string | null) => void;
}

export function WorkspaceSharePanel({ onSaved }: WorkspaceSharePanelProps) {
  const currentWorkspace = useWorkspaceStore((state) => state.currentWorkspace);
  const updateWorkspace = useWorkspaceStore((state) => state.updateWorkspace);
  const saveWorkspace = useWorkspaceStore((state) => state.saveWorkspace);
  const publishWorkspace = useWorkspaceStore((state) => state.publishWorkspace);
  const unpublishWorkspace = useWorkspaceStore(
    (state) => state.unpublishWorkspace,
  );

  const [externalLink, setExternalLink] = useState(
    currentWorkspace?.publicLink ?? "",
  );
  const [linkSaving, setLinkSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [unpublishing, setUnpublishing] = useState(false);
  const [copiedPublic, setCopiedPublic] = useState(false);
  const [copiedEditor, setCopiedEditor] = useState(false);

  useEffect(() => {
    setExternalLink(currentWorkspace?.publicLink ?? "");
  }, [currentWorkspace?.publicLink]);

  const projectName = currentWorkspace?.projectName?.trim() ?? "";
  const projectDescription = currentWorkspace?.projectDescription?.trim() ?? "";

  // Simplified publish requirements - just name and description
  const requirements = useMemo(() => {
    const description =
      projectDescription || currentWorkspace?.description?.trim() || "";

    return [
      {
        id: "title",
        label: "Project name",
        met: projectName.length >= 3,
        helper: "Give your project a name (at least 3 characters)",
      },
      {
        id: "description",
        label: "Description",
        met: description.length >= 20,
        helper: "Write a brief description (at least 20 characters)",
      },
    ];
  }, [projectName, projectDescription, currentWorkspace?.description]);

  const completedRequirements = requirements.filter((item) => item.met).length;
  const readyToPublish = completedRequirements === requirements.length;

  if (!currentWorkspace) {
    return null;
  }

  const isPublic = Boolean(currentWorkspace.isPublic);
  const slug = currentWorkspace.slug ?? "";
  const publishedAt = currentWorkspace.publishedAt ?? null;

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  const publicUrl = slug
    ? `${baseUrl ? `${baseUrl}/p/${slug}` : `/p/${slug}`}`
    : "";
  const editorUrl = `${baseUrl ? `${baseUrl}/project/${currentWorkspace.code}` : `/project/${currentWorkspace.code}`}`;

  const publishedAtLabel = publishedAt
    ? formatDistanceToNow(new Date(publishedAt), { addSuffix: true })
    : null;

  const handlePublish = async () => {
    if (!readyToPublish) {
      toast.error(
        `Almost there! ${requirements.find((r) => !r.met)?.helper || "Complete the requirements to publish."}`,
      );
      return;
    }

    setPublishing(true);
    try {
      const updated = await publishWorkspace(currentWorkspace.code);
      onSaved?.(updated.publishedAt ?? updated.lastModified ?? null);
      toast.success(
        "🎉 Project published! It's now live in Buffalo's project directory.",
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to publish project.";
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
      const message =
        error instanceof Error ? error.message : "Failed to unpublish project.";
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

  const handleCopyEditorUrl = () => {
    void navigator.clipboard.writeText(editorUrl);
    setCopiedEditor(true);
    setTimeout(() => setCopiedEditor(false), 2000);
    toast.success("Editor link copied to clipboard.");
  };

  const handleExternalLinkSave = async () => {
    setLinkSaving(true);
    try {
      const trimmed = externalLink.trim();
      updateWorkspace({ publicLink: trimmed.length > 0 ? trimmed : undefined });
      await saveWorkspace();
      const latestTimestamp =
        useWorkspaceStore.getState().currentWorkspace?.lastModified ?? null;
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
            <CardTitle className="text-lg text-foreground">
              Share your project
            </CardTitle>
            {readyToPublish ? (
              <Badge
                variant="outline"
                className="rounded-full border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
              >
                <CheckCircle className="mr-1 h-3 w-3" />
                Ready
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="rounded-full border-white/20 text-xs text-muted-foreground"
              >
                {completedRequirements}/{requirements.length}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="text-sm text-muted-foreground">
            Make your project visible in Buffalo&apos;s project directory. Anyone can
            view it and leave feedback.
          </p>

          <div className="space-y-3">
            {requirements.map((item) => (
              <div
                key={item.id}
                className={cn(
                  "flex items-start gap-3 rounded-2xl border px-4 py-3 transition-all",
                  item.met
                    ? "border-emerald-500/30 bg-emerald-500/5"
                    : "border-white/10 bg-white/5",
                )}
              >
                {item.met ? (
                  <CheckCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-400" />
                ) : (
                  <div className="mt-0.5 h-5 w-5 flex-shrink-0 rounded-full border-2 border-white/30" />
                )}
                <div className="flex-1">
                  <p className="text-sm font-medium text-foreground">
                    {item.label}
                  </p>
                  {!item.met && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.helper}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {readyToPublish && (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-emerald-100">
              <ShieldCheck className="h-5 w-5 flex-shrink-0" />
              <p className="text-sm">
                You&apos;re all set! Click below to make your project public.
              </p>
            </div>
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
            <CardTitle className="text-lg text-foreground">
              Share links
            </CardTitle>
            <Badge
              variant="outline"
              className="rounded-full border-white/20 text-xs text-muted-foreground"
            >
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
              Publish when you&rsquo;re ready. Only you can see this project
              right now.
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
                {copiedPublic ? (
                  <CheckCircle className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              This is the link students and mentors will visit once the project
              is public.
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
              <Input
                value={editorUrl}
                readOnly
                className="flex-1 cursor-text bg-white/5 text-sm text-muted-foreground"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyEditorUrl}
                className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
              >
                {copiedEditor ? (
                  <CheckCircle className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Private editor link for you and collaborators.
            </p>
          </div>

          <div className="space-y-2">
            <Label
              htmlFor="external-link"
              className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70"
            >
              External link (optional)
            </Label>
            <Input
              id="external-link"
              value={externalLink}
              onChange={(event) => setExternalLink(event.target.value)}
              placeholder="https://your-demo.com"
            />
            <p className="text-xs text-muted-foreground">
              Point interested mentors to a demo, GitHub repo, pitch deck, or
              landing page.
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
