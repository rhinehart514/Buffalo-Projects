/**
 * Workspace Components
 *
 * Organized by feature:
 * - canvas/     - Business Model Canvas
 * - documents/  - Document management
 * - layout/     - Editor layout
 * - project/    - Project views
 * - common/     - Shared components (includes WorkspaceDeleteDialog)
 * - hooks/      - Custom hooks
 *
 * Note: Publishing folder removed in Jan 2026 Pivot - all projects are private
 */

// Canvas
export * from "./canvas";

// Documents
export * from "./documents";

// Layout
export * from "./layout";

// Project
export * from "./project";

// Common
export * from "./common";

// Hooks
export { useEditorShortcuts } from "./hooks/useEditorShortcuts";
