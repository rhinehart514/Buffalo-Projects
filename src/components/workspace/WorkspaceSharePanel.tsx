"use client";

import { formatDistanceToNow } from "date-fns";
import {
  CheckCircle,
  Copy,
  ExternalLink,
  ShieldCheck,
  Globe,
  Lock,
  Link as LinkIcon,
  AlertCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui-next";
import { Button } from "@/components/ui-next";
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
      const timestamp = updated.publishedAt
        ? new Date(updated.publishedAt).toISOString()
        : (updated.lastModified ?? null);
      onSaved?.(timestamp);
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
    <div className="w-full space-y-8">
      {/* Status Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-bold text-foreground">
            Share & Publish
          </h2>
          <p className="mt-2 text-base text-muted-foreground">
            Make your project visible to the Buffalo community
          </p>
        </div>
        <Badge
          className={cn(
            "px-3 py-1.5 text-sm",
            isPublic
              ? "bg-emerald-500/10 text-emerald-400"
              : "bg-white/5 text-muted-foreground",
          )}
        >
          {isPublic ? (
            <>
              <Globe className="mr-1.5 h-3.5 w-3.5" />
              Published
            </>
          ) : (
            <>
              <Lock className="mr-1.5 h-3.5 w-3.5" />
              Private
            </>
          )}
        </Badge>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left Column - Publish Gate */}
        <div className="space-y-6">
          {/* Publish Requirements Card */}
          <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-foreground">
                Publishing Checklist
              </h3>
              <Badge variant="outline">
                {completedRequirements}/{requirements.length}
              </Badge>
            </div>

            <div className="space-y-3">
              {requirements.map((item) => (
                <div
                  key={item.id}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-4 transition-all",
                    item.met
                      ? "border-emerald-500/30 bg-emerald-500/5"
                      : "border-white/10 bg-white/[0.02]",
                  )}
                >
                  <div className="mt-0.5 flex-shrink-0">
                    {item.met ? (
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20">
                        <CheckCircle className="h-4 w-4 text-emerald-400" />
                      </div>
                    ) : (
                      <div className="h-5 w-5 rounded-full border-2 border-white/30" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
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

            {/* Ready Banner */}
            {readyToPublish && !isPublic && (
              <div className="mt-4 flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                <ShieldCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-400" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-emerald-100">
                    Ready to publish!
                  </p>
                  <p className="mt-1 text-xs text-emerald-200/80">
                    Your project meets all requirements to go live
                  </p>
                </div>
              </div>
            )}

            {/* Publish Actions */}
            <div className="mt-6 flex flex-col gap-3">
              {!isPublic ? (
                <Button
                  onClick={() => {
                    void handlePublish();
                  }}
                  disabled={!readyToPublish || publishing}
                  isLoading={publishing}
                  size="lg"
                  block
                >
                  {publishing ? "Publishing…" : "Publish Project"}
                </Button>
              ) : (
                <>
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-center">
                    <p className="text-sm font-medium text-emerald-100">
                      Project is live
                    </p>
                    {publishedAtLabel && (
                      <p className="mt-1 text-xs text-emerald-200/80">
                        Published {publishedAtLabel}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      void handleUnpublish();
                    }}
                    disabled={unpublishing}
                    isLoading={unpublishing}
                    size="md"
                    block
                  >
                    {unpublishing ? "Unpublishing…" : "Unpublish Project"}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right Column - Share Links */}
        <div className="space-y-6">
          {/* Public Link */}
          <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-6">
            <div className="mb-4 flex items-center gap-2">
              <Globe className="h-5 w-5 text-primary" />
              <h3 className="text-lg font-bold text-foreground">Public URL</h3>
            </div>

            {isPublic && publicUrl ? (
              <>
                <div className="flex gap-2">
                  <Input
                    value={publicUrl}
                    readOnly
                    className="flex-1 cursor-text bg-white/5 text-sm font-mono text-muted-foreground"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCopyPublicUrl}
                    leftIcon={copiedPublic ? <CheckCircle /> : <Copy />}
                  />
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  Share this link with mentors and the Buffalo community
                </p>
                <Button
                  variant="outline"
                  size="md"
                  block
                  leftIcon={<ExternalLink />}
                  onClick={() => {
                    window.open(publicUrl, "_blank", "noopener,noreferrer");
                  }}
                  className="mt-4"
                >
                  View Public Page
                </Button>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-white/[0.02] p-8 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white/5">
                  <Lock className="h-6 w-6 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  Not published yet
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Publish your project to generate a public link
                </p>
              </div>
            )}
          </div>

          {/* Workspace Link */}
          <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-6">
            <div className="mb-4 flex items-center gap-2">
              <LinkIcon className="h-5 w-5 text-primary" />
              <h3 className="text-lg font-bold text-foreground">
                Workspace URL
              </h3>
            </div>

            <div className="flex gap-2">
              <Input
                value={editorUrl}
                readOnly
                className="flex-1 cursor-text bg-white/5 text-sm font-mono text-muted-foreground"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyEditorUrl}
                leftIcon={copiedEditor ? <CheckCircle /> : <Copy />}
              />
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Private editor link for you and collaborators
            </p>
          </div>

          {/* External Link */}
          <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-6">
            <div className="mb-4 flex items-center gap-2">
              <ExternalLink className="h-5 w-5 text-primary" />
              <h3 className="text-lg font-bold text-foreground">
                External Link
              </h3>
              <Badge variant="outline" className="ml-auto text-xs">
                Optional
              </Badge>
            </div>

            <Input
              value={externalLink}
              onChange={(event) => setExternalLink(event.target.value)}
              placeholder="https://your-demo.com"
              className="bg-white/5"
            />
            <p className="mt-3 text-xs text-muted-foreground">
              Link to your demo, GitHub repo, or landing page
            </p>
            <div className="mt-4 flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                disabled={linkSaving}
                isLoading={linkSaving}
                onClick={() => {
                  void handleExternalLinkSave();
                }}
              >
                {linkSaving ? "Saving…" : "Save Link"}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Privacy Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">
        <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-blue-400" />
        <div className="flex-1">
          <p className="text-sm text-blue-100">
            <strong>Privacy:</strong> Published projects are visible to anyone
            with the link. Your workspace editor remains private.
          </p>
        </div>
      </div>
    </div>
  );
}

export default WorkspaceSharePanel;
