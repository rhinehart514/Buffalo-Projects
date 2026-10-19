"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { readProjectBrief, type ProjectBriefView } from "./api";

export type BriefStatus = "loading" | "ready" | "error" | "disabled";

export interface ProjectBriefController {
  readonly status: BriefStatus;
  readonly brief: ProjectBriefView | null;
  readonly error: string | null;
  /** True once one read succeeded; the Goals view stays mounted after that. */
  readonly available: boolean;
  readonly reload: () => Promise<void>;
}

/**
 * Loads the Project brief for the Goals view. Viewers of a Project that no
 * owner enrolled through the allowlist get `disabled` and never see the view;
 * a later failed refresh keeps the last good brief on screen beside the error.
 */
export function useProjectBrief(projectId: string): ProjectBriefController {
  const [status, setStatus] = useState<BriefStatus>("loading");
  const [brief, setBrief] = useState<ProjectBriefView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [available, setAvailable] = useState(false);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = latest.current + 1;
    latest.current = request;
    const result = await readProjectBrief(projectId);
    if (request !== latest.current) {
      return;
    }
    if (result.kind === "ready") {
      setBrief(result.brief);
      setError(null);
      setStatus("ready");
      setAvailable(true);
      return;
    }
    if (result.kind === "disabled") {
      setBrief(null);
      setError(null);
      setStatus("disabled");
      setAvailable(false);
      return;
    }
    setError(result.message);
    setStatus("error");
  }, [projectId]);

  useEffect(() => {
    setStatus("loading");
    setBrief(null);
    setAvailable(false);
    void reload();
  }, [reload]);

  return { status, brief, error, available, reload };
}
