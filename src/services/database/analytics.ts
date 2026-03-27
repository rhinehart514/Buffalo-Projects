/**
 * Analytics-related operations (view tracking, appreciations, comment counts).
 * These are deprecated delegations to workspaceMetricsService.
 */

import { workspaceMetricsService } from "../workspaceMetricsService";

/** @deprecated Use workspaceMetricsService.incrementViewCount() directly */
export async function incrementViewCount(code: string): Promise<void> {
  return workspaceMetricsService.incrementViewCount(code);
}

/** @deprecated Use workspaceMetricsService.incrementAppreciation() directly */
export async function incrementAppreciation(code: string): Promise<number> {
  return workspaceMetricsService.incrementAppreciation(code);
}

/** @deprecated Use workspaceMetricsService.adjustCommentCount() directly */
export async function adjustCommentCount(
  code: string,
  delta: number,
): Promise<void> {
  return workspaceMetricsService.adjustCommentCount(code, delta);
}
