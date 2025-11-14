"use client";
import { formatDistanceToNow } from "date-fns";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Stack } from "@/components/layout";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
  Textarea,
} from "@/components/unified";
import { WorkspaceErrorBoundary } from "@/components/workspace/WorkspaceErrorBoundary";
import type { WorkspaceTabId } from "@/components/workspace/WorkspaceTabs";
import { useAutosave } from "@/hooks/useAutosave";
import {
  AlertCircle,
  Check,
  Loader2,
  ChevronRight,
  History,
  Maximize2,
  Minimize2,
} from "@/icons";
import { cn } from "@/lib/utils";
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

const ProjectOverview = dynamic(
  () =>
    import("@/components/workspace/ProjectOverview").then((mod) => ({
      default: mod.ProjectOverview,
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

const ProjectJourney = dynamic(
  () =>
    import("@/components/workspace/ProjectJourney").then((mod) => ({
      default: mod.ProjectJourney,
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

const WorkspacePrivacyPanel = dynamic(
  () =>
    import("@/components/workspace/WorkspacePrivacyPanel").then((mod) => ({
      default: mod.WorkspacePrivacyPanel,
    })),
  {
    loading: () => <Skeleton className="h-96 w-full rounded-3xl" />,
    ssr: false,
  },
);

const QuickPublishPanel = dynamic(
  () =>
    import("@/components/workspace/QuickPublishPanel").then((mod) => ({
      default: mod.QuickPublishPanel,
    })),
  {
    loading: () => <Skeleton className="h-full w-full rounded-3xl" />,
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

  const [activeTab, setActiveTab] = useState<WorkspaceTabId>("basics");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saved">("idle");
  const [isSnapshotDialogOpen, setSnapshotDialogOpen] = useState(false);
  const [snapshotNote, setSnapshotNote] = useState("");
  const [isSnapshotSaving, setIsSnapshotSaving] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isVersionHistoryCollapsed, setIsVersionHistoryCollapsed] =
    useState(true);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [isWorkspaceCollapsed, setIsWorkspaceCollapsed] = useState(true);
  const [revealedSections, setRevealedSections] = useState<Set<WorkspaceTabId>>(
    new Set(["basics"]),
  );
  const [hasLoadedRevealState, setHasLoadedRevealState] = useState(false);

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
    setHasLoadedRevealState(false); // Reset reveal state flag for new workspace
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

  // Getting Public is now the default mode for all projects
  // Users can toggle to Workspace Beta when they need advanced tools

  // Load revealed sections from localStorage on mount
  useEffect(() => {
    if (!currentWorkspace || loading) {
      return;
    }

    const stored = localStorage.getItem(
      `workspace-${currentWorkspace.code}-revealed-sections`,
    );

    if (stored) {
      try {
        const parsed = JSON.parse(stored) as string[];
        setRevealedSections(new Set(parsed as WorkspaceTabId[]));
      } catch (error) {
        console.error("Failed to parse revealed sections:", error);
      }
    }

    // Mark that we've loaded the state (even if nothing was stored)
    setHasLoadedRevealState(true);
  }, [currentWorkspace, loading]);

  // Persist revealed sections to localStorage
  useEffect(() => {
    // Only persist after we've loaded initial state from localStorage
    if (!currentWorkspace || !hasLoadedRevealState) {
      return;
    }

    localStorage.setItem(
      `workspace-${currentWorkspace.code}-revealed-sections`,
      JSON.stringify(Array.from(revealedSections)),
    );
  }, [revealedSections, currentWorkspace, hasLoadedRevealState]);

  // Function to reveal the next section in order
  const handleRevealNextSection = (currentSection: WorkspaceTabId) => {
    const sectionOrder: WorkspaceTabId[] = [
      "basics",
      "media",
      "links",
      "community",
      "team",
      "publish",
    ];
    const currentIndex = sectionOrder.indexOf(currentSection);
    const nextSection = sectionOrder[currentIndex + 1];

    if (nextSection) {
      setRevealedSections((prev) => new Set([...prev, nextSection]));
      setActiveTab(nextSection);
    }
  };

  // Track when user explores Workspace Beta
  useEffect(() => {
    if (
      currentWorkspace &&
      !isWorkspaceCollapsed &&
      typeof window !== "undefined"
    ) {
      // Mark that user has seen Workspace Beta for this project
      localStorage.setItem(
        `workspace-${currentWorkspace.code}-seen-beta`,
        "true",
      );
    }
  }, [currentWorkspace, isWorkspaceCollapsed]);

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

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd/Ctrl + B: Toggle sidebar
      if ((e.metaKey || e.ctrlKey) && e.key === "b") {
        e.preventDefault();
        setIsSidebarCollapsed((prev) => !prev);
      }
      // Cmd/Ctrl + S: Manual save
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        void handleManualSave();
      }
      // Cmd/Ctrl + Shift + S: Create snapshot
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === "s") {
        e.preventDefault();
        setSnapshotDialogOpen(true);
      }
      // Cmd/Ctrl + K: Toggle version history
      if ((e.metaKey || e.ctrlKey) && e.key === "k" && activeTab === "canvas") {
        e.preventDefault();
        setIsVersionHistoryCollapsed((prev) => !prev);
      }
      // F11 or Cmd/Ctrl + Shift + F: Toggle full-screen mode
      if (
        e.key === "F11" ||
        ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === "f")
      ) {
        e.preventDefault();
        setIsFullScreen((prev) => !prev);
        // Also auto-collapse sidebar in full-screen
        if (!isFullScreen) {
          setIsSidebarCollapsed(true);
        }
      }
      // Escape: Exit full-screen mode
      if (e.key === "Escape" && isFullScreen) {
        e.preventDefault();
        setIsFullScreen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeTab, handleManualSave, isFullScreen]);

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
        toast.success(
          "Snapshot & journal entry saved. Pivot detected! Check the Pivots tab.",
        );
      } else {
        toast.success("Snapshot & journal entry saved.");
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
            onClick={() => router.push("/profile")}
            className="rounded-full px-4 text-sm"
          >
            Back to profile
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex min-h-screen",
        isFullScreen && "fixed inset-0 z-50 bg-[#0a0a0a]",
      )}
    >
      {/* Context Panel (Left Sidebar) - Hidden in full-screen */}
      {currentWorkspace && !showLoadingState && !isFullScreen && (
        <WorkspaceContextPanel
          workspace={currentWorkspace}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onSnapshotClick={() => setSnapshotDialogOpen(true)}
          onSaveClick={() => {
            void handleManualSave();
          }}
          isSaving={isSaving}
          onCollapseChange={setIsSidebarCollapsed}
          isWorkspaceCollapsed={isWorkspaceCollapsed}
          onToggleWorkspaceCollapsed={() =>
            setIsWorkspaceCollapsed(!isWorkspaceCollapsed)
          }
          revealedSections={revealedSections}
        />
      )}

      {/* Main Content Area - Full viewport utilization */}
      <div
        className={cn(
          "flex-1 transition-all duration-300 min-h-screen",
          // Minimal padding for canvas to maximize space
          activeTab === "canvas" ? "p-1.5 lg:p-2" : "p-4 lg:p-6",
          isFullScreen && "p-3 overflow-auto",
          !isFullScreen && currentWorkspace && !showLoadingState && "pt-16",
        )}
        style={{
          marginLeft: isFullScreen
            ? "0"
            : currentWorkspace && !showLoadingState
              ? isSidebarCollapsed
                ? "4rem"
                : "18rem"
              : "0",
          maxWidth: activeTab === "canvas" || isFullScreen ? "none" : "1600px",
          width: activeTab === "canvas" ? "100%" : "auto",
        }}
      >
        <Stack
          gap={activeTab === "canvas" ? "sm" : "lg"}
          className={cn(activeTab === "canvas" && "w-full max-w-none")}
        >
          {/* Compact Status Bar with Controls */}
          {!showLoadingState && (
            <>
              <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 backdrop-blur">
                <div className="flex items-center gap-2">
                  {activeTab === "canvas" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsFullScreen(!isFullScreen)}
                      className="flex h-6 items-center gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                      title={
                        isFullScreen
                          ? "Exit full-screen (F11)"
                          : "Enter full-screen (F11)"
                      }
                    >
                      {isFullScreen ? (
                        <>
                          <Minimize2 className="h-3 w-3 shrink-0" />{" "}
                          <span className="whitespace-nowrap">
                            Exit Full-Screen
                          </span>
                        </>
                      ) : (
                        <>
                          <Maximize2 className="h-3 w-3 shrink-0" />{" "}
                          <span className="whitespace-nowrap">Full-Screen</span>
                        </>
                      )}
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  {(isSaving || isAutosaving) && (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  )}
                  {!isSaving && !isAutosaving && saveStatus === "saved" && (
                    <Check className="h-3 w-3 text-green-500" />
                  )}
                  <span className="text-xs">{statusLabel}</span>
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
              {isWorkspaceCollapsed && currentWorkspace ? (
                <QuickPublishPanel
                  workspace={currentWorkspace}
                  onExpand={() => setIsWorkspaceCollapsed(false)}
                  activeSection={
                    activeTab as
                      | "basics"
                      | "media"
                      | "links"
                      | "community"
                      | "team"
                      | "publish"
                  }
                  onContinue={handleRevealNextSection}
                />
              ) : (
                <section className={cn(activeTab === "canvas" && "w-full")}>
                  {activeTab === "overview" && currentWorkspace ? (
                    <ProjectOverview
                      workspace={currentWorkspace}
                      onNavigateToTab={setActiveTab}
                    />
                  ) : null}
                  {activeTab === "canvas" ? <BusinessModelCanvas /> : null}
                  {activeTab === "journey" ? <ProjectJourney /> : null}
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
                  {activeTab === "privacy" && currentWorkspace ? (
                    <WorkspacePrivacyPanel workspace={currentWorkspace} />
                  ) : null}
                </section>
              )}
            </WorkspaceErrorBoundary>
          )}
          <Dialog
            open={isSnapshotDialogOpen}
            onOpenChange={setSnapshotDialogOpen}
          >
            <DialogContent className="max-w-md border-white/10 bg-[#0b0d0f]/90">
              <DialogHeader>
                <DialogTitle className="font-display text-xl text-foreground">
                  Save snapshot & journal entry
                </DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground">
                  Capture this moment in your project&apos;s history. Your note
                  will be saved to both the version snapshot and your journal.
                </DialogDescription>
              </DialogHeader>
              <Textarea
                value={snapshotNote}
                onChange={(event) => setSnapshotNote(event.target.value)}
                placeholder="Example: Added evidence from customer interviews and updated revenue streams. Realized our target audience is actually small businesses, not consumers."
                rows={5}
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
                  className="flex items-center gap-2 rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                >
                  {isSnapshotSaving ? (
                    <>
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                      <span className="whitespace-nowrap">Saving…</span>
                    </>
                  ) : (
                    <span className="whitespace-nowrap">Save snapshot</span>
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Stack>
      </div>

      {/* Version History Panel (Right Sidebar) - Shows only on Canvas tab */}
      {currentWorkspace &&
        !showLoadingState &&
        activeTab === "canvas" &&
        !isFullScreen && (
          <div
            className={cn(
              "flex-shrink-0 border-l border-white/10 bg-gradient-to-b from-white/[0.02] to-transparent transition-all duration-300",
              isVersionHistoryCollapsed ? "w-12" : "w-80",
            )}
          >
            <div className="sticky top-0 h-screen overflow-hidden flex flex-col">
              {/* Header with toggle */}
              <button
                onClick={() =>
                  setIsVersionHistoryCollapsed(!isVersionHistoryCollapsed)
                }
                className="flex items-center justify-between gap-2 border-b border-white/10 p-4 text-left transition-colors hover:bg-white/[0.03]"
                title={
                  isVersionHistoryCollapsed
                    ? "Show version history (⌘K)"
                    : "Hide version history (⌘K)"
                }
              >
                {!isVersionHistoryCollapsed ? (
                  <>
                    <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-foreground">
                      <History className="h-4 w-4" />
                      Version History
                    </h3>
                    <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform duration-200 rotate-180" />
                  </>
                ) : (
                  <History className="h-4 w-4 mx-auto text-muted-foreground" />
                )}
              </button>

              {/* Version history content */}
              {!isVersionHistoryCollapsed && (
                <div className="flex-1 overflow-y-auto p-4">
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
              )}
            </div>
          </div>
        )}
    </div>
  );
}

export default WorkspaceEditor;
