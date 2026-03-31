import { render, screen, fireEvent } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// ─── Mocks ──────────────────────────────────────────────────────────

// Mock next/navigation
const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  useParams: () => ({ id: "test-workspace-id" }),
}));

// Mock next/dynamic — resolve all dynamic imports as simple stubs
vi.mock("next/dynamic", () => ({
  default: (
    _loader: () => Promise<{ default: React.ComponentType }>,
    _opts?: { loading?: () => React.ReactNode },
  ) => {
    // Return a stub component that renders something identifiable
    const DynamicStub = ({
      children,
      className,
    }: {
      children?: React.ReactNode;
      className?: string;
    }) => {
      return (
        <div data-testid="dynamic-component" className={className}>
          {children}
        </div>
      );
    };
    DynamicStub.displayName = "DynamicStub";
    return DynamicStub;
  },
}));

// Mock sonner toast
vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
    info: vi.fn(),
  },
}));

// Mock useEditorShortcuts (relative to test file in __tests__/)
vi.mock("../../hooks/useEditorShortcuts", () => ({
  useEditorShortcuts: vi.fn(),
}));

// Mock useAutosave
vi.mock("@/hooks/useAutosave", () => ({
  useAutosave: () => ({
    performSave: vi.fn(),
    saveNow: vi.fn(),
    cancelPending: vi.fn(),
    clearQueue: vi.fn(),
    state: {
      isSaving: false,
      isPending: false,
      isDirty: false,
      lastSaved: null,
      retryCount: 0,
    },
  }),
}));

// Mock EditorStatusBar (relative to test file in __tests__/)
vi.mock("../EditorStatusBar", () => ({
  EditorStatusBar: ({ statusLabel }: { statusLabel: string }) => (
    <div data-testid="editor-status-bar">{statusLabel}</div>
  ),
}));

// Mock VersionHistoryPanel
vi.mock("../VersionHistoryPanel", () => ({
  VersionHistoryPanel: () => <div data-testid="version-history-panel" />,
}));

// Mock WorkspaceErrorBoundary (up two levels from __tests__)
vi.mock("../../common/WorkspaceErrorBoundary", () => ({
  WorkspaceErrorBoundary: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="error-boundary">{children}</div>
  ),
}));

// Mock UnifiedImportDialog
vi.mock("@/components/import", () => ({
  UnifiedImportDialog: () => <div data-testid="import-dialog" />,
}));

// Mock layout components
vi.mock("@/components/layout", () => ({
  Stack: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

// Mock unified UI components
vi.mock("@/components/unified", () => ({
  Alert: ({ children }: { children: React.ReactNode }) => (
    <div role="alert">{children}</div>
  ),
  AlertDescription: ({ children }: { children: React.ReactNode }) => (
    <span>{children}</span>
  ),
  AlertTitle: ({ children }: { children: React.ReactNode }) => (
    <strong>{children}</strong>
  ),
  Button: ({
    children,
    onClick,
    disabled,
    className: _className,
    variant,
    ...rest
  }: {
    children: React.ReactNode;
    onClick?: () => void;
    disabled?: boolean;
    className?: string;
    variant?: string;
  }) => (
    <button
      onClick={onClick}
      disabled={disabled}
      data-variant={variant}
      {...rest}
    >
      {children}
    </button>
  ),
  Dialog: ({
    children,
    open,
    onOpenChange: _onOpenChange,
  }: {
    children: React.ReactNode;
    open: boolean;
    onOpenChange: (v: boolean) => void;
  }) => (open ? <div data-testid="dialog">{children}</div> : null),
  DialogContent: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogDescription: ({ children }: { children: React.ReactNode }) => (
    <p>{children}</p>
  ),
  DialogFooter: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogHeader: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogTitle: ({ children }: { children: React.ReactNode }) => (
    <h2>{children}</h2>
  ),
  Skeleton: ({ className }: { className?: string }) => (
    <div data-testid="skeleton" className={className} />
  ),
  Textarea: (props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => (
    <textarea {...props} />
  ),
}));

// Mock icons
vi.mock("@/icons", () => ({
  AlertCircle: () => <span data-testid="alert-circle-icon" />,
  Loader2: () => <span data-testid="loader-icon" />,
}));

// Mock cn utility
vi.mock("@/lib/utils", () => ({
  cn: (...args: unknown[]) => args.filter(Boolean).join(" "),
}));

// Mock urlAnalyzerService
vi.mock("@/services/urlAnalyzerService", () => ({
  urlAnalyzerService: {
    normalizeURL: vi.fn((url: string) => url),
    isValidURL: vi.fn(() => true),
    importFromURL: vi.fn(),
  },
}));

// ─── Workspace Store Mock ───────────────────────────────────────────

const defaultStoreValues: Record<string, unknown> = {
  currentWorkspace: null,
  loading: false,
  error: null,
  loadWorkspace: vi.fn(),
  clearWorkspace: vi.fn(),
  clearError: vi.fn(),
  updateWorkspace: vi.fn(),
  saveWorkspace: vi.fn().mockResolvedValue(undefined),
  saveAndCreateSnapshot: vi.fn().mockResolvedValue(false),
};

let storeOverrides: Record<string, unknown> = {};

vi.mock("@/stores/workspaceStore", () => ({
  useWorkspaceStore: Object.assign(
    (selector: (state: Record<string, unknown>) => unknown) => {
      const merged = { ...defaultStoreValues, ...storeOverrides };
      return selector(merged);
    },
    {
      getState: () => ({ ...defaultStoreValues, ...storeOverrides }),
    },
  ),
}));

// ─── Import component after mocks ───────────────────────────────────

import { WorkspaceEditor } from "../WorkspaceEditor";

// ─── Helpers ────────────────────────────────────────────────────────

function makeWorkspace(overrides: Record<string, unknown> = {}) {
  return {
    code: "test-workspace-id",
    projectName: "Test Project",
    description: "A test workspace",
    oneLiner: "Test one-liner",
    publishTrack: "full",
    lastModified: "2026-03-20T00:00:00.000Z",
    bmcData: {},
    documents: [],
    tags: [],
    embeds: {},
    evidenceLinks: {},
    ...overrides,
  };
}

// ─── Tests ──────────────────────────────────────────────────────────

describe("WorkspaceEditor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storeOverrides = {};
  });

  // 1. Renders loading skeleton while workspace loads
  it("renders loading skeleton while workspace loads", () => {
    storeOverrides = { loading: true, currentWorkspace: null };

    render(<WorkspaceEditor workspaceId="test-workspace-id" />);

    const skeletons = screen.getAllByTestId("skeleton");
    expect(skeletons.length).toBeGreaterThan(0);
  });

  // 2. Renders error state when workspace not found
  it("renders error state when workspace not found", () => {
    storeOverrides = { error: "Workspace not found" };

    render(<WorkspaceEditor workspaceId="test-workspace-id" />);

    expect(screen.getByText("Workspace not found")).toBeInTheDocument();
    expect(
      screen.getByText(
        /The project you're looking for may have been moved or deleted/,
      ),
    ).toBeInTheDocument();
  });

  // 3. Renders generic error alert for non-404 errors
  it("renders error alert for generic errors", () => {
    storeOverrides = {
      error: "Network timeout",
      currentWorkspace: makeWorkspace(),
    };

    render(<WorkspaceEditor workspaceId="test-workspace-id" />);

    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByText("Network timeout")).toBeInTheDocument();
  });

  // 4. Status bar shows correct save state
  it("status bar shows correct label when idle", () => {
    storeOverrides = { currentWorkspace: makeWorkspace() };

    render(<WorkspaceEditor workspaceId="test-workspace-id" />);

    const statusBar = screen.getByTestId("editor-status-bar");
    expect(statusBar).toBeInTheDocument();
    // With lastModified set and no active save, it should show "Last saved ..."
    expect(statusBar.textContent).toMatch(/Last saved/);
  });

  // 5. Not-found state shows correct buttons (links to /dashboard)
  it("not-found state shows buttons that navigate to /dashboard", () => {
    storeOverrides = { error: "Workspace not found" };

    render(<WorkspaceEditor workspaceId="test-workspace-id" />);

    const createButton = screen.getByText("Create new project");
    const backButton = screen.getByText("Back to profile");

    expect(createButton).toBeInTheDocument();
    expect(backButton).toBeInTheDocument();

    // Click "Create new project" navigates to /dashboard
    fireEvent.click(createButton);
    expect(mockPush).toHaveBeenCalledWith("/dashboard");

    // Click "Back to profile" navigates to /dashboard
    fireEvent.click(backButton);
    expect(mockPush).toHaveBeenCalledWith("/dashboard");
  });

  // 6. No skipped tests to unskip (file didn't exist), but verify it loads workspace on mount
  it("calls loadWorkspace on mount", () => {
    const loadWorkspace = vi.fn();
    storeOverrides = { loadWorkspace };

    render(<WorkspaceEditor workspaceId="test-workspace-id" />);

    expect(loadWorkspace).toHaveBeenCalledWith("test-workspace-id");
  });

  // 7. Renders workspace title when loaded (via context panel dynamic component)
  it("renders main content area when workspace is loaded", () => {
    storeOverrides = { currentWorkspace: makeWorkspace() };

    render(<WorkspaceEditor workspaceId="test-workspace-id" />);

    // The error boundary wrapper should be present (workspace loaded, not loading)
    expect(screen.getByTestId("error-boundary")).toBeInTheDocument();
    // Dynamic component stubs should render
    const dynamicComponents = screen.getAllByTestId("dynamic-component");
    expect(dynamicComponents.length).toBeGreaterThan(0);
  });

  // 8. Snapshot dialog can open (via context panel snapshot click callback)
  // Since the snapshot dialog's open state is internal, we test the Dialog renders
  // when isSnapshotDialogOpen would be true. We can trigger it indirectly if the
  // WorkspaceContextPanel mock calls onSnapshotClick. Let's test the dialog content
  // by checking the Dialog component is not visible by default.
  it("snapshot dialog is not visible by default", () => {
    storeOverrides = { currentWorkspace: makeWorkspace() };

    render(<WorkspaceEditor workspaceId="test-workspace-id" />);

    // Dialog should not be open
    expect(screen.queryByTestId("dialog")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Save snapshot & journal entry"),
    ).not.toBeInTheDocument();
  });

  // 9. Navigation buttons work in not-found state
  it("Create new project button navigates to /dashboard (not /workspace/new)", () => {
    storeOverrides = { error: "Workspace not found" };

    render(<WorkspaceEditor workspaceId="test-workspace-id" />);

    fireEvent.click(screen.getByText("Create new project"));
    expect(mockPush).toHaveBeenCalledWith("/dashboard");
    // Verify it does NOT navigate to old routes
    expect(mockPush).not.toHaveBeenCalledWith("/workspace/new");
    expect(mockPush).not.toHaveBeenCalledWith("/profile");
  });

  it("Back to profile button navigates to /dashboard (not /profile)", () => {
    storeOverrides = { error: "Workspace not found" };

    render(<WorkspaceEditor workspaceId="test-workspace-id" />);

    fireEvent.click(screen.getByText("Back to profile"));
    expect(mockPush).toHaveBeenCalledWith("/dashboard");
    expect(mockPush).not.toHaveBeenCalledWith("/profile");
  });

  // 10. Error boundary wraps content
  it("wraps tab content in WorkspaceErrorBoundary", () => {
    storeOverrides = { currentWorkspace: makeWorkspace() };

    render(<WorkspaceEditor workspaceId="test-workspace-id" />);

    expect(screen.getByTestId("error-boundary")).toBeInTheDocument();
  });

  // ─── Additional tests ─────────────────────────────────────────────

  it("clears error and workspace on mount", () => {
    const clearError = vi.fn();
    const clearWorkspace = vi.fn();
    storeOverrides = { clearError, clearWorkspace };

    const { unmount } = render(
      <WorkspaceEditor workspaceId="test-workspace-id" />,
    );

    expect(clearError).toHaveBeenCalled();

    // On unmount, clearWorkspace should be called
    unmount();
    expect(clearWorkspace).toHaveBeenCalled();
  });

  it("does not show loading skeletons when workspace is already loaded", () => {
    storeOverrides = {
      loading: false,
      currentWorkspace: makeWorkspace(),
    };

    render(<WorkspaceEditor workspaceId="test-workspace-id" />);

    // Should not have the loading grid of 6 skeletons
    const _skeletons = screen.queryAllByTestId("skeleton");
    // There may be skeletons from dynamic loading stubs, but not the 6-grid
    // The key indicator is the status bar is present (not shown during loading)
    expect(screen.getByTestId("editor-status-bar")).toBeInTheDocument();
  });

  it("shows loading state when loading and workspace code does not match", () => {
    storeOverrides = {
      loading: true,
      currentWorkspace: makeWorkspace({ code: "different-id" }),
    };

    render(<WorkspaceEditor workspaceId="test-workspace-id" />);

    const skeletons = screen.getAllByTestId("skeleton");
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it("does not show loading when loading but workspace code matches", () => {
    storeOverrides = {
      loading: true,
      currentWorkspace: makeWorkspace({ code: "test-workspace-id" }),
    };

    render(<WorkspaceEditor workspaceId="test-workspace-id" />);

    // Status bar should be visible (loading skeletons not shown)
    expect(screen.getByTestId("editor-status-bar")).toBeInTheDocument();
  });

  it("status bar shows Never saved when no lastModified", () => {
    storeOverrides = {
      currentWorkspace: makeWorkspace({ lastModified: null }),
    };

    render(<WorkspaceEditor workspaceId="test-workspace-id" />);

    const statusBar = screen.getByTestId("editor-status-bar");
    expect(statusBar.textContent).toBe("Never saved");
  });

  it("not-found state shows alert icon", () => {
    storeOverrides = { error: "Workspace not found" };

    render(<WorkspaceEditor workspaceId="test-workspace-id" />);

    expect(screen.getByTestId("alert-circle-icon")).toBeInTheDocument();
  });
});
