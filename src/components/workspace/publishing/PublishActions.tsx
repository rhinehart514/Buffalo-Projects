/**
 * Publish Actions
 *
 * Publish/unpublish controls and public URL display.
 */

"use client";

import { useState } from "react";
import { toast } from "sonner";

import { usePublishForm } from "./PublishFormContext";

import { Button, Switch, Label } from "@/components/unified";
import {
  Globe,
  Lock,
  Check,
  Loader2,
  Copy,
  ExternalLink,
  Share2,
} from "@/icons";
import { cn } from "@/lib/utils";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { getPublicProjectUrl } from "@/utils/projectUrls";

export function PublishActions() {
  const { state, dispatch, save, workspace } = usePublishForm();
  const [copied, setCopied] = useState(false);

  const publishWorkspace = useWorkspaceStore((s) => s.publishWorkspace);
  const unpublishWorkspace = useWorkspaceStore((s) => s.unpublishWorkspace);

  // Get public URL
  const publicUrl = workspace.isPublic
    ? `${typeof window !== "undefined" ? window.location.origin : ""}${getPublicProjectUrl(workspace)}`
    : null;

  // Handle publish toggle
  const handlePublishToggle = async (checked: boolean) => {
    dispatch({ type: "SET_IS_PUBLIC", payload: checked });

    // Auto-save when toggling publish state
    await save(checked);

    if (checked) {
      try {
        await publishWorkspace(workspace.code);
        toast.success("Project published!", {
          description: "Your project is now visible in the community gallery",
        });
      } catch (error) {
        console.error("Failed to publish:", error);
        dispatch({ type: "SET_IS_PUBLIC", payload: false });
        toast.error("Failed to publish project");
      }
    } else {
      try {
        await unpublishWorkspace(workspace.code);
        toast.success("Project unpublished", {
          description: "Your project is now private",
        });
      } catch (error) {
        console.error("Failed to unpublish:", error);
        dispatch({ type: "SET_IS_PUBLIC", payload: true });
        toast.error("Failed to unpublish project");
      }
    }
  };

  // Copy URL to clipboard
  const handleCopyUrl = async () => {
    if (!publicUrl) {
      return;
    }

    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      toast.success("Link copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy link");
    }
  };

  // Open public page
  const handleViewPublic = () => {
    if (!publicUrl) {
      return;
    }
    window.open(publicUrl, "_blank");
  };

  return (
    <div className="space-y-4">
      {/* Publish Toggle */}
      <div className="rounded-lg border border-white/10 bg-white/[0.02] p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {state.isPublic ? (
              <div className="h-10 w-10 rounded-full bg-emerald-500/20 flex items-center justify-center">
                <Globe className="h-5 w-5 text-emerald-400" />
              </div>
            ) : (
              <div className="h-10 w-10 rounded-full bg-white/10 flex items-center justify-center">
                <Lock className="h-5 w-5 text-muted-foreground" />
              </div>
            )}
            <div>
              <p className="font-medium text-foreground">
                {state.isPublic ? "Published" : "Draft"}
              </p>
              <p className="text-xs text-muted-foreground">
                {state.isPublic
                  ? "Visible in community gallery"
                  : "Only you can see this"}
              </p>
            </div>
          </div>

          <Switch
            checked={state.isPublic}
            onCheckedChange={(checked) => void handlePublishToggle(checked)}
            disabled={state.isSaving}
          />
        </div>

        {/* Public URL (when published) */}
        {state.isPublic && publicUrl && (
          <div className="space-y-2 pt-2 border-t border-white/5">
            <Label className="text-xs text-muted-foreground">
              Your public link
            </Label>
            <div className="flex items-center gap-2">
              <div className="flex-1 px-3 py-2 rounded-md bg-white/5 border border-white/10 text-sm text-muted-foreground truncate font-mono">
                {publicUrl}
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void handleCopyUrl()}
                className="text-muted-foreground hover:text-foreground"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={handleViewPublic}
                className="text-muted-foreground hover:text-foreground"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Save Button (for drafts) */}
      <div className="flex items-center gap-2">
        <Button
          onClick={() => void save()}
          disabled={state.isSaving || (!state.isDirty && !state.isPublic)}
          className={cn("flex-1", state.isDirty && "ring-2 ring-primary/50")}
        >
          {state.isSaving ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : state.isDirty ? (
            "Save Changes"
          ) : (
            "Saved"
          )}
        </Button>

        {/* Share button (when published) */}
        {state.isPublic && (
          <Button
            variant="outline"
            onClick={() => void handleCopyUrl()}
            className="border-white/10 text-muted-foreground hover:text-foreground"
          >
            <Share2 className="h-4 w-4 mr-2" />
            Share
          </Button>
        )}
      </div>

      {/* Dirty indicator */}
      {state.isDirty && (
        <p className="text-xs text-amber-400 text-center">
          You have unsaved changes
        </p>
      )}
    </div>
  );
}
