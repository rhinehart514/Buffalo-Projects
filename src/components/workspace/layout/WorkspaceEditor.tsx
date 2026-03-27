"use client";

import { formatDistanceToNow } from "date-fns";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { WorkspaceErrorBoundary } from "../common/WorkspaceErrorBoundary";
import { useEditorShortcuts } from "../hooks/useEditorShortcuts";

import { EditorStatusBar } from "./EditorStatusBar";
import { SnapshotDialog } from "./SnapshotDialog";
import { getStatusLabel } from "./statusUtils";
import { VersionHistoryPanel } from "./VersionHistoryPanel";
import {
  mergeFileImportFields,
  mergeUrlImportResult,
  reconcileDocumentsWithLinks,
} from "./workspaceImportUtils";
import type { WorkspaceTabId } from "./WorkspaceTabs";

import { UnifiedImportDialog } from "@/components/import";
import { Stack } from "@/components/layout";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Skeleton,
} from "@/components/unified";
import { useAutosave } from "@/hooks/useAutosave";
import { AlertCircle } from "@/icons";
import { cn } from "@/lib/utils";
import { urlAnalyzerService } from "@/services/urlAnalyzerService";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { Workspace } from "@/types";
import { logger } from "@/utils/logger";
// Code-split workspace components - only load active tab
const WorkspaceContextPanel = dynamic(
  () =>
    import("./WorkspaceContextPanel").then((mod) => ({
      default: mod.WorkspaceContextPanel,
    })),
  {
    loading: () => <div className="h-full w-72 animate-pulse bg-white/5" />,
    ssr: false,
  },
);

const ProjectOverview = dynamic(
  () =>
    import("../project/ProjectOverview").then((mod) => ({
      default: mod.ProjectOverview,
    })),
  {
    loading: () => <Skeleton className="h-96 w-full rounded-3xl" />,
    ssr: false,
  },
);

const BusinessModelCanvas = dynamic(
  () =>
    import("../canvas/BusinessModelCanvas").then((mod) => ({
      default: mod.BusinessModelCanvasRefactored,
    })),
  {
    loading: () => <Skeleton className="h-96 w-full rounded-3xl" />,
    ssr: false, // Workspace is always client-side
  },
);

const DocumentManager = dynamic(
  () =>
    import("../documents/DocumentManager").then((mod) => ({
      default: mod.DocumentManager,
    })),
  {
    loading: () => <Skeleton className="h-96 w-full rounded-3xl" />,
    ssr: false,
  },
);

const ProjectJourney = dynamic(
  () =>
    import("../project/ProjectJourney").then((mod) => ({
      default: mod.ProjectJourney,
    })),
  {
    loading: () => <Skeleton className="h-96 w-full rounded-3xl" />,
    ssr: false,
  },
);

const WeeklyUpdates = dynamic(
  () =>
    import("../project/WeeklyUpdates").then((mod) => ({
      default: mod.WeeklyUpdates,
    })),
  {
    loading: () => <Skeleton className="h-96 w-full rounded-3xl" />,
    ssr: false,
  },
);

interface WorkspaceEditorProps {
  workspaceId: string;
}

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
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isVersionHistoryCollapsed, setIsVersionHistoryCollapsed] =
    useState(true);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);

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
      logger.error("Autosave failed after retries:", error);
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

  // Auto-set publishTrack to "full" if not set (skip TrackSelector entirely)
  useEffect(() => {
    if (currentWorkspace && !currentWorkspace.publishTrack) {
      updateWorkspace({ publishTrack: "full" });
    }
  }, [currentWorkspace, updateWorkspace]);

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

  // Warn user about unsaved changes before leaving the page
  useEffect(() => {
    if (!dirty) {
      return;
    }
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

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

  // Keyboard shortcuts via extracted hook
  useEditorShortcuts({
    activeTab,
    isFullScreen,
    actions: {
      onToggleSidebar: () => setIsSidebarCollapsed((prev) => !prev),
      onManualSave: () => void handleManualSave(),
      onOpenSnapshot: () => setSnapshotDialogOpen(true),
      onToggleVersionHistory: () =>
        setIsVersionHistoryCollapsed((prev) => !prev),
      onToggleFullScreen: () => {
        setIsFullScreen((prev) => !prev);
        if (!isFullScreen) {
          setIsSidebarCollapsed(true);
        }
      },
      onExitFullScreen: () => setIsFullScreen(false),
    },
  });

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
      logger.error("Snapshot save failed", snapshotError);
      toast.error("Unable to save snapshot right now.");
    } finally {
      setIsSnapshotSaving(false);
    }
  };

  const handleDocumentsChange = (documents: Workspace["documents"]) => {
    const current = useWorkspaceStore.getState().currentWorkspace;
    const result = reconcileDocumentsWithLinks(
      documents,
      current?.evidenceLinks,
    );
    updateWorkspace(result);
  };

  const handleUrlImport = useCallback(
    async (url: string) => {
      if (!currentWorkspace || !url.trim()) {
        return;
      }

      const normalizedUrl = urlAnalyzerService.normalizeURL(url.trim());
      if (!urlAnalyzerService.isValidURL(normalizedUrl)) {
        toast.error("Please enter a valid URL");
        return;
      }

      try {
        const importResult =
          await urlAnalyzerService.importFromURL(normalizedUrl);
        const updates = mergeUrlImportResult(currentWorkspace, importResult);

        if (updates) {
          updateWorkspace(updates);
          toast.success("Data imported and merged into project");
        } else {
          toast.info("No new data to import - all fields already filled");
        }
      } catch (err) {
        logger.error("Import failed:", err);
        toast.error("Failed to import from URL");
      }
    },
    [currentWorkspace, updateWorkspace],
  );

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
    } catch (_err) {
      lastSavedLabel = "Recently";
    }
  }

  const statusLabel = getStatusLabel({
    isSaving,
    isAutosaving,
    isDirty: dirty,
    saveStatus,
    lastSavedLabel: resolvedLastSavedTimestamp ? lastSavedLabel : null,
  });

  const showLoadingState =
    loading && (!currentWorkspace || currentWorkspace.code !== workspaceId);

  const hasNotFoundError = error === "Workspace not found";

  if (hasNotFoundError) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
        <AlertCircle className="h-10 w-10 text-blue-500" />
        <div className="space-y-1">
          <h2 className="font-display text-2xl text-white">
            Workspace not found
          </h2>
          <p className="text-sm text-neutral-400">
            The project you&apos;re looking for may have been moved or deleted.
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => router.push("/dashboard")}
            className="rounded-full px-4 text-sm border-white/20 bg-white/5 text-white hover:bg-white/10"
          >
            Create new project
          </Button>
          <Button
            onClick={() => router.push("/dashboard")}
            className="rounded-full px-4 text-sm bg-white text-black hover:bg-neutral-200"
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
        />
      )}

      {/* Main Content Area - Full viewport utilization */}
      <div
        className={cn(
          "flex-1 transition-all duration-300 min-h-screen",
          // Standard padding for ALL tabs
          "p-4 lg:p-6",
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
          maxWidth: isFullScreen ? "none" : "1600px",
        }}
      >
        <Stack gap="lg">
          {/* Compact Status Bar with Controls */}
          {!showLoadingState && (
            <EditorStatusBar
              activeTab={activeTab}
              isFullScreen={isFullScreen}
              isSaving={isSaving}
              isAutosaving={isAutosaving}
              saveStatus={saveStatus}
              statusLabel={statusLabel}
              onToggleFullScreen={() => setIsFullScreen(!isFullScreen)}
            />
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
              {/* Main content - tab-based navigation */}
              <section className="w-full">
                {activeTab === "overview" && currentWorkspace ? (
                  <ProjectOverview
                    workspace={currentWorkspace}
                    onNavigateToTab={setActiveTab}
                  />
                ) : null}
                {activeTab === "updates" ? <WeeklyUpdates /> : null}
                {activeTab === "canvas" ? <BusinessModelCanvas /> : null}
                {activeTab === "journey" && currentWorkspace ? (
                  <ProjectJourney />
                ) : null}
                {activeTab === "documents" && currentWorkspace ? (
                  <DocumentManager
                    documents={currentWorkspace.documents ?? []}
                    onDocumentsChange={handleDocumentsChange}
                    workspaceCode={currentWorkspace.code}
                  />
                ) : null}
              </section>
            </WorkspaceErrorBoundary>
          )}
          <SnapshotDialog
            open={isSnapshotDialogOpen}
            onOpenChange={setSnapshotDialogOpen}
            snapshotNote={snapshotNote}
            onSnapshotNoteChange={setSnapshotNote}
            onSave={() => {
              void handleSnapshotSave();
            }}
            isSaving={isSnapshotSaving}
          />

          {/* Unified Import Dialog - URL + File tabs */}
          <UnifiedImportDialog
            open={isImportDialogOpen}
            onOpenChange={setIsImportDialogOpen}
            onUrlImport={handleUrlImport}
            onImportComplete={(result) => {
              if (currentWorkspace && result.bmcData) {
                const mergedBmc = mergeFileImportFields(
                  currentWorkspace.bmcData,
                  result.bmcData as Record<string, unknown>,
                );
                if (mergedBmc) {
                  updateWorkspace({ bmcData: mergedBmc });
                  toast.success("File imported and merged into project");
                } else {
                  toast.info("No new data to import from file");
                }
              }
            }}
          />
        </Stack>
      </div>

      {/* Version History Panel (Right Sidebar) - Shows only on Canvas tab */}
      {currentWorkspace &&
        !showLoadingState &&
        activeTab === "canvas" &&
        !isFullScreen && (
          <VersionHistoryPanel
            isCollapsed={isVersionHistoryCollapsed}
            onToggleCollapsed={() =>
              setIsVersionHistoryCollapsed(!isVersionHistoryCollapsed)
            }
            onRestoreComplete={() => {
              setSaveStatus("saved");
              if (saveStatusTimeoutRef.current) {
                clearTimeout(saveStatusTimeoutRef.current);
              }
              saveStatusTimeoutRef.current = setTimeout(() => {
                setSaveStatus("idle");
              }, 2000);
            }}
          />
        )}
    </div>
  );
}
