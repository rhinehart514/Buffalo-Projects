"use client";
import { formatDistanceToNow } from "date-fns";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Container, Stack } from "@/components/layout";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/Skeleton";
import { Button } from "@/components/ui-next";
import { Textarea } from "@/components/ui-next";
import { WorkspaceErrorBoundary } from "@/components/workspace/WorkspaceErrorBoundary";
import type { WorkspaceTabId } from "@/components/workspace/WorkspaceTabs";
import { useAutosave } from "@/hooks/useAutosave";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { Workspace, CanvasBlockId, ProjectDocument } from "@/types";
// import { calculateWorkspaceCompletion } from "@/utils/workspaceCompletion";

// Code-split workspace components - only load active tab
const WorkspaceContextPanel = dynamic(
  () =>
    import("@/components/workspace/WorkspaceContextPanel").then((mod) => ({
      default: mod.WorkspaceContextPanel,
    })),
  {
    loading: () => <div className="h-full w-72 animate-pulse bg-white/5" />,
    ssr: false,
  },
);

const WorkspaceAssistPanel = dynamic(
  () =>
    import("@/components/workspace/WorkspaceAssistPanel").then((mod) => ({
      default: mod.WorkspaceAssistPanel,
    })),
  {
    loading: () => <div className="h-full w-96 animate-pulse bg-white/5" />,
    ssr: false,
  },
);

const WorkspaceOverview = dynamic(
  () =>
    import("@/components/workspace/WorkspaceOverview").then((mod) => ({
      default: mod.WorkspaceOverview,
    })),
  {
    loading: () => <Skeleton className="h-96 w-full rounded-3xl" />,
    ssr: false,
  },
);

const BusinessModelCanvas = dynamic(
  () => import("@/components/workspace/BusinessModelCanvas"),
  {
    loading: () => <Skeleton className="h-96 w-full rounded-3xl" />,
    ssr: false, // Workspace is always client-side
  },
);

const ProjectJournal = dynamic(
  () =>
    import("@/components/workspace/ProjectJournal").then((mod) => ({
      default: mod.ProjectJournal,
    })),
  {
    loading: () => <Skeleton className="h-96 w-full rounded-3xl" />,
    ssr: false,
  },
);

const PivotTimeline = dynamic(
  () =>
    import("@/components/workspace/PivotTimeline").then((mod) => ({
      default: mod.PivotTimeline,
    })),
  {
    loading: () => <Skeleton className="h-96 w-full rounded-3xl" />,
    ssr: false,
  },
);

const DocumentManager = dynamic(
  () => import("@/components/workspace/DocumentManager"),
  {
    loading: () => <Skeleton className="h-96 w-full rounded-3xl" />,
    ssr: false,
  },
);

const VersionHistory = dynamic(
  () => import("@/components/workspace/VersionHistory"),
  {
    loading: () => <Skeleton className="h-96 w-full rounded-3xl" />,
    ssr: false,
  },
);

const WorkspaceSharePanel = dynamic(
  () => import("@/components/workspace/WorkspaceSharePanel"),
  {
    loading: () => <Skeleton className="h-96 w-full rounded-3xl" />,
    ssr: false,
  },
);

interface WorkspaceEditorProps {
  workspaceId: string;
}

// const STAGE_LABELS: Record<string, string> = {
//   idea: "Idea",
//   research: "Research",
//   planning: "Planning",
//   building: "Building",
//   testing: "Testing",
//   launching: "Launching",
//   scaling: "Scaling",
// };

const AUTOSAVE_INTERVAL = 10_000;

export function WorkspaceEditor({ workspaceId }: WorkspaceEditorProps) {
  const router = useRouter();
  const currentWorkspace = useWorkspaceStore((state) => state.currentWorkspace);
  const loadWorkspace = useWorkspaceStore((state) => state.loadWorkspace);
  const clearWorkspace = useWorkspaceStore((state) => state.clearWorkspace);
  const clearError = useWorkspaceStore((state) => state.clearError);
  const updateWorkspace = useWorkspaceStore((state) => state.updateWorkspace);
  const saveWorkspace = useWorkspaceStore((state) => state.saveWorkspace);
  const saveAndCreateSnapshot = useWorkspaceStore(
    (state) => state.saveAndCreateSnapshot,
  );
  const loading = useWorkspaceStore((state) => state.loading);
  const error = useWorkspaceStore((state) => state.error);

  const [activeTab, setActiveTab] = useState<WorkspaceTabId>("overview");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saved">("idle");
  const [isSnapshotDialogOpen, setSnapshotDialogOpen] = useState(false);
  const [snapshotNote, setSnapshotNote] = useState("");
  const [isSnapshotSaving, setIsSnapshotSaving] = useState(false);

  const saveStatusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const lastAutosaveTokenRef = useRef<string | null>(null);

  // Use new autosave hook with mutex-based concurrency control
  const {
    performSave: triggerAutosave,
    saveNow: saveImmediately,
    cancelPending: cancelAutosave,
    clearQueue: clearAutosaveQueue,
    state: autosaveState,
  } = useAutosave({
    interval: AUTOSAVE_INTERVAL,
    maxRetries: 3,
    onSuccess: () => {
      // Mark as saved in UI
      setSaveStatus("saved");
      if (saveStatusTimeoutRef.current) {
        clearTimeout(saveStatusTimeoutRef.current);
      }
      saveStatusTimeoutRef.current = setTimeout(() => {
        setSaveStatus("idle");
      }, 2000);
    },
    onError: (error) => {
      console.error("Autosave failed after retries:", error);
      // Error toast is handled by the hook
    },
  });

  // Aliases for backward compatibility
  const isSaving = autosaveState.isSaving;
  const isAutosaving = autosaveState.isPending || autosaveState.isSaving;
  const dirty = autosaveState.isDirty;

  useEffect(() => {
    clearError();
    lastAutosaveTokenRef.current = null;
    void loadWorkspace(workspaceId);

    return () => {
      // Cancel any pending saves and clear queue on workspace switch
      clearAutosaveQueue();
      clearWorkspace();
      lastAutosaveTokenRef.current = null;
    };
  }, [
    workspaceId,
    loadWorkspace,
    clearWorkspace,
    clearError,
    clearAutosaveQueue,
  ]);

  // Reset save status when workspace loads
  useEffect(() => {
    if (currentWorkspace) {
      setSaveStatus("idle");
    }
  }, [currentWorkspace]);

  useEffect(() => {
    if (!isSnapshotDialogOpen) {
      setSnapshotNote("");
      setIsSnapshotSaving(false);
    }
  }, [isSnapshotDialogOpen]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (saveStatusTimeoutRef.current) {
        clearTimeout(saveStatusTimeoutRef.current);
      }
    };
  }, []);

  const workspaceCode = currentWorkspace?.code;
  const workspaceLastModified = currentWorkspace?.lastModified ?? "no-ts";

  // Trigger autosave when workspace changes
  useEffect(() => {
    if (!workspaceCode || loading) {
      return;
    }

    const autosaveToken = `${workspaceCode}:${workspaceLastModified}`;
    if (autosaveToken === lastAutosaveTokenRef.current) {
      return;
    }

    lastAutosaveTokenRef.current = autosaveToken;

    // Trigger autosave via the hook
    triggerAutosave(async () => {
      await saveWorkspace();
      return (
        useWorkspaceStore.getState().currentWorkspace?.lastModified ??
        new Date().toISOString()
      );
    });
  }, [
    workspaceCode,
    workspaceLastModified,
    loading,
    triggerAutosave,
    saveWorkspace,
  ]);

  const handleManualSave = useCallback(async () => {
    if (!currentWorkspace) {
      return;
    }

    // Use immediate save (bypasses debounce)
    await saveImmediately(async () => {
      await saveWorkspace();
      const latest =
        useWorkspaceStore.getState().currentWorkspace?.lastModified ??
        currentWorkspace.lastModified;
      toast.success("Workspace saved successfully");
      return latest;
    });
  }, [currentWorkspace, saveWorkspace, saveImmediately]);

  const handleSnapshotSave = async () => {
    if (!currentWorkspace) {
      return;
    }

    // Cancel any pending autosaves before snapshot
    cancelAutosave();

    setIsSnapshotSaving(true);
    try {
      const pivotDetected = await saveAndCreateSnapshot(snapshotNote);
      // Snapshot saves bypass autosave system
      setSaveStatus("saved");
      if (saveStatusTimeoutRef.current) {
        clearTimeout(saveStatusTimeoutRef.current);
      }
      saveStatusTimeoutRef.current = setTimeout(() => {
        setSaveStatus("idle");
      }, 2000);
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

    const filteredLinks = Object.entries(existingLinks).reduce<
      Record<CanvasBlockId, string[]>
    >(
      (acc, [field, docIds]) => {
        const filtered =
          docIds?.filter((docId) => validDocumentIds.has(docId)) ?? [];
        if (filtered.length > 0) {
          acc[field as CanvasBlockId] = filtered;
        }
        return acc;
      },
      {} as Record<CanvasBlockId, string[]>,
    );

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

    updateWorkspace({
      documents: documentsWithLinks,
      evidenceLinks: filteredLinks,
    });
  };

  const resolvedLastSavedTimestamp =
    autosaveState.lastSaved ?? currentWorkspace?.lastModified ?? null;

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

  // (computed labels and completion moved out; not needed in this component)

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
            onClick={() => router.push("/workspace/new")}
            className="rounded-full px-4 text-sm"
          >
            Create new project
          </Button>
          <Button
            onClick={() => router.push("/workspace")}
            className="rounded-full px-4 text-sm"
          >
            Back to workspace
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      {/* Context Panel (Left Sidebar) */}
      {currentWorkspace && !showLoadingState && (
        <WorkspaceContextPanel
          workspace={currentWorkspace}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onSnapshotClick={() => setSnapshotDialogOpen(true)}
          onSaveClick={() => {
            void handleManualSave();
          }}
          isSaving={isSaving}
        />
      )}

      {/* Main Content Area - offset by sidebars */}
      <div
        className="flex-1 transition-all duration-300"
        style={{
          marginLeft: currentWorkspace && !showLoadingState ? "18rem" : "0",
          marginRight: currentWorkspace && !showLoadingState ? "24rem" : "0",
        }}
      >
        <Container size="lg" padding={true}>
          <Stack gap="lg">
            {/* Minimal Status Bar */}
            {!showLoadingState && (
              <>
                <div className="flex items-center justify-end rounded-lg border border-white/10 bg-white/5 px-4 py-2 backdrop-blur">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {(isSaving || isAutosaving) && (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    )}
                    {!isSaving && !isAutosaving && saveStatus === "saved" && (
                      <Check className="h-3 w-3 text-green-500" />
                    )}
                    <span>{statusLabel}</span>
                  </div>
                </div>
                {/* Screen reader live region for save status */}
                <div
                  role="status"
                  aria-live="polite"
                  aria-atomic="true"
                  className="sr-only"
                >
                  {statusLabel}
                </div>
              </>
            )}

            {error && !showLoadingState && !hasNotFoundError ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Something went wrong</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            {showLoadingState ? (
              <Stack gap="sm">
                <Skeleton className="h-6 w-56 rounded-full" />
                <div className="grid gap-4 md:grid-cols-3">
                  {Array.from({ length: 6 }).map((_, index) => (
                    <Skeleton
                      key={`loading-block-${index}`}
                      className="h-48 rounded-3xl"
                    />
                  ))}
                </div>
              </Stack>
            ) : (
              <WorkspaceErrorBoundary
                workspaceId={workspaceId}
                onSaveAttempt={async () => {
                  await saveWorkspace();
                }}
                onReset={() => {
                  clearError();
                  void loadWorkspace(workspaceId);
                }}
              >
                <section>
                  {activeTab === "overview" && currentWorkspace ? (
                    <WorkspaceOverview
                      workspace={currentWorkspace}
                      onNavigateToTab={setActiveTab}
                    />
                  ) : null}
                  {activeTab === "canvas" ? (
                    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
                      <Stack gap="md">
                        <BusinessModelCanvas />
                      </Stack>
                      <VersionHistory
                        onRestoreComplete={() => {
                          // Mark workspace as saved after restore
                          setSaveStatus("saved");
                          if (saveStatusTimeoutRef.current) {
                            clearTimeout(saveStatusTimeoutRef.current);
                          }
                          saveStatusTimeoutRef.current = setTimeout(() => {
                            setSaveStatus("idle");
                          }, 2000);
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
                      onSaved={() => {
                        // Mark workspace as saved after publish
                        setSaveStatus("saved");
                        if (saveStatusTimeoutRef.current) {
                          clearTimeout(saveStatusTimeoutRef.current);
                        }
                        saveStatusTimeoutRef.current = setTimeout(() => {
                          setSaveStatus("idle");
                        }, 2000);
                      }}
                    />
                  ) : null}
                </section>
              </WorkspaceErrorBoundary>
            )}
            <Dialog
              open={isSnapshotDialogOpen}
              onOpenChange={setSnapshotDialogOpen}
            >
              <DialogContent className="max-w-md border-white/10 bg-[#0b0d0f]/90">
                <DialogHeader>
                  <DialogTitle className="font-display text-xl text-foreground">
                    Save snapshot
                  </DialogTitle>
                  <DialogDescription className="text-sm text-muted-foreground">
                    Add an optional note so teammates understand what changed in
                    this version.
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
          </Stack>
        </Container>
      </div>

      {/* Assist Panel (Right Sidebar) */}
      {currentWorkspace && !showLoadingState && (
        <WorkspaceAssistPanel
          workspace={currentWorkspace}
          activeTab={activeTab}
        />
      )}
    </div>
  );
}

export default WorkspaceEditor;
