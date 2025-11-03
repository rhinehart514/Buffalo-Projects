"use client";

import { formatDistanceToNow } from "date-fns";
import { AlertCircle, Loader2, Save, UploadCloud } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/textarea";
import { BusinessModelCanvas } from "@/components/workspace/BusinessModelCanvas";
import { DocumentManager } from "@/components/workspace/DocumentManager";
import { PivotTimeline } from "@/components/workspace/PivotTimeline";
import { ProjectJournal } from "@/components/workspace/ProjectJournal";
import { VersionHistory } from "@/components/workspace/VersionHistory";
import { WorkspaceSharePanel } from "@/components/workspace/WorkspaceSharePanel";
import { WorkspaceTabs, type WorkspaceTabId } from "@/components/workspace/WorkspaceTabs";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { Workspace, CanvasBlockId, ProjectDocument } from "@/types";

interface WorkspaceEditorProps {
  workspaceId: string;
}

const STAGE_LABELS: Record<string, string> = {
  idea: "Idea",
  research: "Research",
  planning: "Planning",
  building: "Building",
  testing: "Testing",
  launching: "Launching",
  scaling: "Scaling",
};

const AUTOSAVE_INTERVAL = 10_000;

export function WorkspaceEditor({ workspaceId }: WorkspaceEditorProps) {
  const router = useRouter();
  const currentWorkspace = useWorkspaceStore((state) => state.currentWorkspace);
  const loadWorkspace = useWorkspaceStore((state) => state.loadWorkspace);
  const clearWorkspace = useWorkspaceStore((state) => state.clearWorkspace);
  const clearError = useWorkspaceStore((state) => state.clearError);
  const updateWorkspace = useWorkspaceStore((state) => state.updateWorkspace);
  const saveWorkspace = useWorkspaceStore((state) => state.saveWorkspace);
  const saveAndCreateSnapshot = useWorkspaceStore((state) => state.saveAndCreateSnapshot);
  const loading = useWorkspaceStore((state) => state.loading);
  const error = useWorkspaceStore((state) => state.error);

  const [activeTab, setActiveTab] = useState<WorkspaceTabId>("canvas");
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saved">("idle");
  const [isAutosaving, setIsAutosaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [isSnapshotDialogOpen, setSnapshotDialogOpen] = useState(false);
  const [snapshotNote, setSnapshotNote] = useState("");
  const [isSnapshotSaving, setIsSnapshotSaving] = useState(false);

  const autosaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveStatusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPersistedAtRef = useRef<string | null>(null);

  useEffect(() => {
    clearError();
    void loadWorkspace(workspaceId);

    return () => {
      clearWorkspace();
    };
  }, [workspaceId, loadWorkspace, clearWorkspace, clearError]);

  useEffect(() => {
    if (currentWorkspace) {
      lastPersistedAtRef.current = currentWorkspace.lastModified;
      setDirty(false);
      setSaveStatus("idle");
    } else {
      lastPersistedAtRef.current = null;
      setDirty(false);
      setSaveStatus("idle");
    }
  }, [currentWorkspace]);

  useEffect(() => {
    if (!isSnapshotDialogOpen) {
      setSnapshotNote("");
      setIsSnapshotSaving(false);
    }
  }, [isSnapshotDialogOpen]);

  useEffect(() => {
    return () => {
      if (autosaveTimeoutRef.current) {
        clearTimeout(autosaveTimeoutRef.current);
      }
      if (saveStatusTimeoutRef.current) {
        clearTimeout(saveStatusTimeoutRef.current);
      }
    };
  }, []);

  const markWorkspaceSaved = useCallback(
    (timestamp?: string | null) => {
      if (autosaveTimeoutRef.current) {
        clearTimeout(autosaveTimeoutRef.current);
        autosaveTimeoutRef.current = null;
      }

      const resolvedTimestamp =
        timestamp ??
        useWorkspaceStore.getState().currentWorkspace?.lastModified ??
        null;

      if (resolvedTimestamp) {
        lastPersistedAtRef.current = resolvedTimestamp;
      }

      toast.dismiss("autosave-error");
      setDirty(false);
      setIsAutosaving(false);

      if (saveStatusTimeoutRef.current) {
        clearTimeout(saveStatusTimeoutRef.current);
      }
      setSaveStatus("saved");
      saveStatusTimeoutRef.current = setTimeout(() => {
        setSaveStatus("idle");
        saveStatusTimeoutRef.current = null;
      }, 3000);
    },
    []
  );

  const performAutosave = useCallback(async () => {
    const workspace = useWorkspaceStore.getState().currentWorkspace;
    if (!workspace || isSaving) {
      return;
    }

    setIsAutosaving(true);
    try {
      await saveWorkspace();
      const latest =
        useWorkspaceStore.getState().currentWorkspace?.lastModified ??
        workspace.lastModified;
      markWorkspaceSaved(latest);
    } catch (autosaveError) {
      console.error("Autosave failed", autosaveError);
      toast.error("Autosave failed. We'll try again shortly.", {
        id: "autosave-error",
      });
      setDirty(true);
      const retryTimeout = setTimeout(() => {
        autosaveTimeoutRef.current = null;
        void performAutosave();
      }, AUTOSAVE_INTERVAL);
      autosaveTimeoutRef.current = retryTimeout;
    } finally {
      setIsAutosaving(false);
    }
  }, [saveWorkspace, markWorkspaceSaved, isSaving]);

  useEffect(() => {
    if (!currentWorkspace || loading) {
      return;
    }

    const lastPersisted = lastPersistedAtRef.current;
    if (!lastPersisted) {
      lastPersistedAtRef.current = currentWorkspace.lastModified;
      return;
    }

    if (
      currentWorkspace.lastModified === lastPersisted ||
      isSaving ||
      isAutosaving
    ) {
      return;
    }

    setDirty(true);
    setSaveStatus("idle");

    if (autosaveTimeoutRef.current) {
      clearTimeout(autosaveTimeoutRef.current);
    }

    const timeout = setTimeout(() => {
      autosaveTimeoutRef.current = null;
      void performAutosave();
    }, AUTOSAVE_INTERVAL);
    autosaveTimeoutRef.current = timeout;

    return () => {
      clearTimeout(timeout);
    };
  }, [
    currentWorkspace,
    currentWorkspace?.lastModified,
    loading,
    isSaving,
    isAutosaving,
    performAutosave,
  ]);

  const handleManualSave = useCallback(async () => {
    if (!currentWorkspace) {
      return;
    }

    if (autosaveTimeoutRef.current) {
      clearTimeout(autosaveTimeoutRef.current);
      autosaveTimeoutRef.current = null;
    }

    setIsSaving(true);
    setSaveStatus("idle");
    try {
      await saveWorkspace();
      const latest =
        useWorkspaceStore.getState().currentWorkspace?.lastModified ??
        currentWorkspace.lastModified;
      markWorkspaceSaved(latest);
    } catch (saveError) {
      console.error("Manual save failed", saveError);
      toast.error("Unable to save right now. Changes are stored locally.");
      setDirty(true);
    } finally {
      setIsSaving(false);
    }
  }, [currentWorkspace, saveWorkspace, markWorkspaceSaved]);

  const handleSnapshotSave = async () => {
    if (!currentWorkspace) {
      return;
    }

    if (autosaveTimeoutRef.current) {
      clearTimeout(autosaveTimeoutRef.current);
      autosaveTimeoutRef.current = null;
    }

    setIsSnapshotSaving(true);
    try {
      const pivotDetected = await saveAndCreateSnapshot(snapshotNote);
      const latest =
        useWorkspaceStore.getState().currentWorkspace?.lastModified ??
        currentWorkspace.lastModified;
      markWorkspaceSaved(latest);
      if (pivotDetected) {
        toast.success("Snapshot saved. Pivot detected! Check the Pivots tab.");
      } else {
        toast.success("Snapshot saved.");
      }
      setSnapshotDialogOpen(false);
    } catch (snapshotError) {
      console.error("Snapshot save failed", snapshotError);
      toast.error("Unable to save snapshot right now.");
    } finally {
      setIsSnapshotSaving(false);
    }
  };

  const handleDocumentsChange = (documents: Workspace["documents"]) => {
    const current = useWorkspaceStore.getState().currentWorkspace;
    const existingLinks = current?.evidenceLinks ?? {};
    const validDocumentIds = new Set(documents.map((doc) => doc.id));

    const filteredLinks = Object.entries(existingLinks).reduce<Record<CanvasBlockId, string[]>>(
      (acc, [field, docIds]) => {
      const filtered = docIds?.filter((docId) => validDocumentIds.has(docId)) ?? [];
      if (filtered.length > 0) {
        acc[field as CanvasBlockId] = filtered;
      }
      return acc;
    }, {} as Record<CanvasBlockId, string[]>);

    const documentsWithLinks = documents.map((doc) => {
      const linkedFields = Object.entries(filteredLinks)
        .filter(([, docIds]) => docIds?.includes(doc.id))
        .map(([field]) => field as CanvasBlockId);

      if (linkedFields.length > 0) {
        return { ...doc, linkedFields };
      }

      if (doc.linkedFields && doc.linkedFields.length > 0) {
        const { linkedFields: _removed, ...rest } = doc;
        return rest as ProjectDocument;
      }

      return doc;
    });

    updateWorkspace({ documents: documentsWithLinks, evidenceLinks: filteredLinks });
  };

  const resolvedLastSavedTimestamp =
    lastPersistedAtRef.current ?? currentWorkspace?.lastModified ?? null;

  let lastSavedLabel = "Never";
  if (resolvedLastSavedTimestamp) {
    try {
      lastSavedLabel = formatDistanceToNow(
        new Date(resolvedLastSavedTimestamp),
        {
          addSuffix: true,
        },
      );
    } catch {
      lastSavedLabel = "Recently";
    }
  }

  const statusLabel = (() => {
    if (isSaving) {
      return "Saving…";
    }
    if (isAutosaving) {
      return "Autosaving…";
    }
    if (dirty) {
      return "Unsaved changes";
    }
    if (saveStatus === "saved") {
      return "All changes saved";
    }
    return resolvedLastSavedTimestamp
      ? `Last saved ${lastSavedLabel}`
      : "Never saved";
  })();

  const stageBadge = currentWorkspace?.stage
    ? STAGE_LABELS[currentWorkspace.stage] ?? currentWorkspace.stage
    : null;

  const locationLabel = currentWorkspace?.location
    ? currentWorkspace.location === "buffalo"
      ? "Buffalo based"
      : currentWorkspace.location === "hybrid"
        ? "Hybrid team"
        : "Remote team"
    : null;

  const tags = currentWorkspace?.tags ?? [];

  const showLoadingState =
    loading && (!currentWorkspace || currentWorkspace.code !== workspaceId);

  const hasNotFoundError = error === "Workspace not found";

  if (hasNotFoundError) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
        <AlertCircle className="h-10 w-10 text-primary" />
        <div className="space-y-1">
          <h2 className="font-display text-2xl text-foreground">
            Workspace not found
          </h2>
          <p className="text-sm text-muted-foreground">
            The project you&apos;re looking for may have been moved or deleted.
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => router.push("/studio/new")}
            className="rounded-full px-4 text-sm"
          >
            Create new project
          </Button>
          <Button
            onClick={() => router.push("/studio")}
            className="rounded-full px-4 text-sm"
          >
            Back to studio
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <header className="space-y-6 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
        {showLoadingState ? (
          <div className="space-y-4">
            <Skeleton className="h-4 w-32 rounded-full" />
            <Skeleton className="h-8 w-48 rounded-full" />
            <Skeleton className="h-10 w-full rounded-2xl" />
          </div>
        ) : (
          <>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-3">
            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
              Project workspace
            </p>
                <h1 className="font-display text-3xl text-foreground sm:text-4xl">
                  {currentWorkspace?.projectName || "Untitled project"}
                </h1>
                <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
                  {currentWorkspace?.projectDescription?.trim() ||
                    "Fill out the canvas, capture journal entries, and keep your pivots close. Everything autosaves as you build."}
                </p>
              </div>
              <div className="flex flex-col items-end gap-3">
                <div className="flex flex-wrap justify-end gap-2">
                  {stageBadge ? (
                    <Badge variant="outline" className="rounded-full border-white/15 text-xs">
                      {stageBadge}
                    </Badge>
                  ) : null}
                  {locationLabel ? (
                    <Badge variant="outline" className="rounded-full border-white/15 text-xs">
                      {locationLabel}
                    </Badge>
                  ) : null}
                  {tags.slice(0, 3).map((tag) => (
                    <Badge key={tag} variant="secondary" className="rounded-full text-xs">
                      {tag}
                    </Badge>
                  ))}
                  {tags.length > 3 ? (
                    <Badge variant="outline" className="rounded-full text-xs text-muted-foreground">
                      +{tags.length - 3} more
                    </Badge>
              ) : null}
            </div>
            <div className="flex items-center gap-3">
              <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                {statusLabel}
              </div>
              <Button
                variant="outline"
                size="sm"
                className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                onClick={() => setSnapshotDialogOpen(true)}
                disabled={isSnapshotSaving || !currentWorkspace}
              >
                Snapshot
              </Button>
              <Button
                size="sm"
                className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                onClick={() => {
                  void handleManualSave();
                    }}
                    disabled={isSaving || !currentWorkspace}
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Saving…
                      </>
                    ) : (
                      <>
                        <Save className="mr-2 h-4 w-4" />
                        Save now
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                    onClick={() => setActiveTab("share")}
                  >
                    <UploadCloud className="mr-2 h-4 w-4" />
                    Share
                  </Button>
                </div>
              </div>
            </div>
            <WorkspaceTabs activeTab={activeTab} onTabChange={setActiveTab} />
          </>
        )}
      </header>

      {error && !showLoadingState && !hasNotFoundError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {showLoadingState ? (
        <div className="space-y-4">
          <Skeleton className="h-6 w-56 rounded-full" />
          <div className="grid gap-4 md:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={`loading-block-${index}`} className="h-48 rounded-3xl" />
            ))}
          </div>
        </div>
      ) : (
        <section className="space-y-10">
          {activeTab === "canvas" ? (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="space-y-6">
                <BusinessModelCanvas />
              </div>
              <VersionHistory
                onRestoreComplete={(timestamp) => {
                  markWorkspaceSaved(timestamp);
                }}
              />
            </div>
          ) : null}
          {activeTab === "journal" ? <ProjectJournal /> : null}
          {activeTab === "pivots" ? <PivotTimeline /> : null}
          {activeTab === "documents" && currentWorkspace ? (
            <DocumentManager
              documents={currentWorkspace.documents ?? []}
              onDocumentsChange={handleDocumentsChange}
              workspaceCode={currentWorkspace.code}
            />
          ) : null}
          {activeTab === "share" ? (
            <WorkspaceSharePanel
              onNavigateToCanvas={() => setActiveTab("canvas")}
              onSaved={(timestamp) => {
                markWorkspaceSaved(timestamp);
              }}
            />
          ) : null}
        </section>
      )}
      <Dialog open={isSnapshotDialogOpen} onOpenChange={setSnapshotDialogOpen}>
        <DialogContent className="max-w-md border-white/10 bg-[#0b0d0f]/90">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-foreground">
              Save snapshot
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Add an optional note so teammates understand what changed in this
              version.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={snapshotNote}
            onChange={(event) => setSnapshotNote(event.target.value)}
            placeholder="Example: Added evidence from customer interviews and updated revenue streams."
            rows={4}
          />
          <DialogFooter className="gap-2">
            <Button
              variant="ghost"
              onClick={() => setSnapshotDialogOpen(false)}
              className="rounded-full px-4 text-xs uppercase tracking-[0.24em] text-muted-foreground hover:text-foreground"
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                void handleSnapshotSave();
              }}
              disabled={isSnapshotSaving}
              className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
            >
              {isSnapshotSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving…
                </>
              ) : (
                "Save snapshot"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default WorkspaceEditor;
