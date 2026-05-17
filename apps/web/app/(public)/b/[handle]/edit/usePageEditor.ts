"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  PROOF_PAGE_SECTIONS,
  type ProofPageSection,
} from "@/constants/proofPageSections";
import { getIdToken } from "@/lib/getIdToken";
import type { Builder, Project } from "@/types/accelerator";

type SaveStatus = "saved" | "saving" | "unsaved" | "error";

interface SectionItem {
  id: ProofPageSection;
  visible: boolean;
}

interface PageEditorReturn {
  builder: Builder | null;
  projects: Project[];
  draft: Partial<Builder>;
  updateField: (field: string, value: unknown) => void;
  saveStatus: SaveStatus;
  isPreviewMode: boolean;
  togglePreview: () => void;
  sectionItems: SectionItem[];
  setSectionItems: (items: SectionItem[]) => void;
  toggleSectionVisibility: (sectionId: string) => void;
  loading: boolean;
  isAuthorized: boolean;
}

function parseSectionOrder(raw?: string[]): SectionItem[] {
  const allSections = [...PROOF_PAGE_SECTIONS];
  const result: SectionItem[] = [];
  const seen = new Set<string>();

  for (const entry of raw ?? allSections) {
    const hidden = typeof entry === "string" && entry.startsWith("-");
    const id = (hidden ? entry.slice(1) : entry) as ProofPageSection;
    if (allSections.includes(id) && !seen.has(id)) {
      result.push({ id, visible: !hidden });
      seen.add(id);
    }
  }

  for (const section of allSections) {
    if (!seen.has(section)) {
      result.push({ id: section, visible: true });
      seen.add(section);
    }
  }

  return result;
}

function sectionItemsToOrder(items: SectionItem[]): string[] {
  return items.map((item) => (item.visible ? item.id : `-${item.id}`));
}

export function usePageEditor(handle: string): PageEditorReturn {
  const [builder, setBuilder] = useState<Builder | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [draft, setDraft] = useState<Partial<Builder>>({});
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [sectionItems, setSectionItemsState] = useState<SectionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(true);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingUpdates = useRef<Record<string, unknown>>({});

  // Fetch builder data
  useEffect(() => {
    let cancelled = false;

    async function fetchBuilder() {
      try {
        const token = await getIdToken();
        if (!token) {
          setIsAuthorized(false);
          setLoading(false);
          return;
        }

        const res = await fetch("/api/builder", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
          setIsAuthorized(false);
          setLoading(false);
          return;
        }

        const [data, projectsRes] = await Promise.all([
          res.json() as Promise<{ builder: Builder | null }>,
          fetch("/api/builder/projects", {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);
        if (cancelled) {
          return;
        }

        if (!data.builder || data.builder.handle !== handle) {
          setIsAuthorized(false);
          setLoading(false);
          return;
        }

        setBuilder(data.builder);
        setSectionItemsState(parseSectionOrder(data.builder.sectionOrder));
        if (projectsRes.ok) {
          const projectData = (await projectsRes.json()) as {
            projects: Project[];
          };
          setProjects(projectData.projects ?? []);
        }
        setLoading(false);
      } catch (_err) {
        if (!cancelled) {
          setIsAuthorized(false);
          setLoading(false);
        }
      }
    }

    void fetchBuilder();
    return () => {
      cancelled = true;
    };
  }, [handle]);

  // Save function
  const save = useCallback(async (updates: Record<string, unknown>) => {
    setSaveStatus("saving");
    try {
      const token = await getIdToken();
      if (!token) {
        setSaveStatus("error");
        return;
      }

      const res = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updates),
      });

      if (!res.ok) {
        setSaveStatus("error");
        return;
      }

      const data = (await res.json()) as { builder: Builder };
      setBuilder(data.builder);
      setSaveStatus("saved");
    } catch (_err) {
      setSaveStatus("error");
    }
  }, []);

  // Debounced save
  const debouncedSave = useCallback(
    (updates: Record<string, unknown>) => {
      // Merge into pending updates
      pendingUpdates.current = { ...pendingUpdates.current, ...updates };
      setSaveStatus("unsaved");

      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }

      debounceRef.current = setTimeout(() => {
        const toSave = { ...pendingUpdates.current };
        pendingUpdates.current = {};
        void save(toSave);
      }, 800);
    },
    [save],
  );

  // Cleanup debounce on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        // Flush pending saves
        if (Object.keys(pendingUpdates.current).length > 0) {
          const toSave = { ...pendingUpdates.current };
          pendingUpdates.current = {};
          void save(toSave);
        }
      }
    };
  }, [save]);

  const updateField = useCallback(
    (field: string, value: unknown) => {
      setDraft((prev) => ({ ...prev, [field]: value }));
      debouncedSave({ [field]: value });
    },
    [debouncedSave],
  );

  const togglePreview = useCallback(() => {
    setIsPreviewMode((prev) => !prev);
  }, []);

  const setSectionItems = useCallback(
    (items: SectionItem[]) => {
      setSectionItemsState(items);
      debouncedSave({ sectionOrder: sectionItemsToOrder(items) });
    },
    [debouncedSave],
  );

  const toggleSectionVisibility = useCallback(
    (sectionId: string) => {
      setSectionItemsState((prev) => {
        const next = prev.map((item) =>
          item.id === sectionId ? { ...item, visible: !item.visible } : item,
        );
        debouncedSave({ sectionOrder: sectionItemsToOrder(next) });
        return next;
      });
    },
    [debouncedSave],
  );

  // Merged builder (base + draft overrides)
  const mergedDraft: Partial<Builder> = { ...draft };

  return {
    builder,
    projects,
    draft: mergedDraft,
    updateField,
    saveStatus,
    isPreviewMode,
    togglePreview,
    sectionItems,
    setSectionItems,
    toggleSectionVisibility,
    loading,
    isAuthorized,
  };
}
