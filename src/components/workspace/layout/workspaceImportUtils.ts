import type { Workspace, CanvasBlockId, ProjectDocument } from "@/types";

/**
 * Merge URL import results into workspace, only filling empty fields.
 * Returns the partial update to apply, or null if nothing changed.
 */
export function mergeUrlImportResult(
  currentWorkspace: Workspace,
  importResult: {
    projectName?: string;
    description?: string;
    oneLiner?: string;
    tags?: string[];
    embeds?: {
      github?: { repoUrl: string; readmeUrl?: string };
      website?: string;
      demo?: string;
    };
    bmcData?: Record<string, unknown>;
  },
): Partial<Workspace> | null {
  const updates: Partial<Workspace> = {};

  if (importResult.projectName && !currentWorkspace.projectName) {
    updates.projectName = importResult.projectName;
  }
  if (importResult.description && !currentWorkspace.description) {
    updates.description = importResult.description;
  }
  if (importResult.oneLiner && !currentWorkspace.oneLiner) {
    updates.oneLiner = importResult.oneLiner;
  }
  if (importResult.tags && importResult.tags.length > 0) {
    const existingTags = currentWorkspace.tags ?? [];
    const newTags = [...new Set([...existingTags, ...importResult.tags])];
    updates.tags = newTags;
  }

  // Handle embeds
  const currentEmbeds = currentWorkspace.embeds ?? {};
  const newEmbeds = { ...currentEmbeds };
  let embedsUpdated = false;

  if (importResult.embeds?.github?.repoUrl && !currentEmbeds.github?.repoUrl) {
    newEmbeds.github = {
      repoUrl: importResult.embeds.github.repoUrl,
      readmeUrl: importResult.embeds.github.readmeUrl,
    };
    embedsUpdated = true;
  }
  if (importResult.embeds?.website && !currentEmbeds.website) {
    newEmbeds.website = importResult.embeds.website;
    embedsUpdated = true;
  }
  if (importResult.embeds?.demo && !currentEmbeds.demo) {
    newEmbeds.demo = importResult.embeds.demo;
    embedsUpdated = true;
  }
  if (embedsUpdated) {
    updates.embeds = newEmbeds;
  }

  // Handle BMC data
  if (importResult.bmcData && Object.keys(importResult.bmcData).length > 0) {
    const currentBmc: Partial<Record<CanvasBlockId, string>> =
      currentWorkspace.bmcData ?? {};
    const mergedBmc: Partial<Record<CanvasBlockId, string>> = {
      ...currentBmc,
    };
    for (const [key, value] of Object.entries(importResult.bmcData)) {
      const bmcKey = key as CanvasBlockId;
      if (typeof value === "string" && value && !currentBmc[bmcKey]) {
        mergedBmc[bmcKey] = value;
      }
    }
    if (Object.keys(mergedBmc).length > Object.keys(currentBmc).length) {
      updates.bmcData = mergedBmc as Record<CanvasBlockId, string>;
    }
  }

  return Object.keys(updates).length > 0 ? updates : null;
}

/**
 * Merge file-import extracted BMC fields into existing workspace BMC data.
 * Returns the merged BMC record, or null if nothing new was added.
 */
export function mergeFileImportFields(
  currentBmc: Partial<Record<CanvasBlockId, string>> | undefined,
  extractedFields: Record<string, unknown>,
): Record<CanvasBlockId, string> | null {
  const existing = currentBmc ?? {};
  const merged = { ...existing };
  let hasUpdates = false;

  for (const [key, value] of Object.entries(extractedFields)) {
    const bmcKey = key as CanvasBlockId;
    if (typeof value === "string" && value && !existing[bmcKey]) {
      merged[bmcKey] = value;
      hasUpdates = true;
    }
  }

  return hasUpdates ? (merged as Record<CanvasBlockId, string>) : null;
}

/**
 * Reconcile documents with evidence links after documents change.
 * Removes stale links and syncs linkedFields on each document.
 */
export function reconcileDocumentsWithLinks(
  documents: Workspace["documents"],
  existingLinks: Partial<Record<CanvasBlockId, string[]>> | undefined,
): {
  documents: ProjectDocument[];
  evidenceLinks: Record<CanvasBlockId, string[]>;
} {
  const validDocumentIds = new Set(documents.map((doc) => doc.id));

  const filteredLinks = Object.entries(existingLinks ?? {}).reduce<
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

  return { documents: documentsWithLinks, evidenceLinks: filteredLinks };
}
