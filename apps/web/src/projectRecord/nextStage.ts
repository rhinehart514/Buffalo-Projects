import type {
  RecordProject,
  RecordSource,
  RecordStage,
  SourceKind,
} from "@buffalo/schema";

// What stands between a project and its next Stage. Pure and free of server
// imports, so the record (core.ts) and the Projects board both read it.

export interface NextStageItem {
  readonly label: string;
  readonly done: boolean;
}

export interface NextStage {
  readonly to: RecordStage;
  readonly items: readonly NextStageItem[];
}

/**
 * The finish line for the next stage: exactly the evidence `stageFrom` counts,
 * nothing a person types. Stage moves on what a source shows, so the list
 * never asks for prose it would not count.
 */
export function nextStageOf(
  project: Pick<RecordProject, "status">,
  stage: RecordStage,
  sources: readonly Pick<RecordSource, "kind">[],
): NextStage | null {
  if (project.status !== "active" || stage === "paid") {
    return null;
  }
  const has = (kind: SourceKind) => sources.some((s) => s.kind === kind);
  if (stage === "idea") {
    return {
      to: "building",
      items: [
        { label: "A repo linked", done: has("repo") },
        { label: "A commit read from it", done: false },
      ],
    };
  }
  if (stage === "building") {
    return {
      to: "live",
      items: [
        { label: "A site linked", done: has("site") },
        {
          label: "The site passes a real check, or a deploy is read",
          done: false,
        },
      ],
    };
  }
  if (stage === "live") {
    return {
      to: "used",
      items: [
        {
          label:
            "A count of users, customers or installs, or a video, episode, event, listing or funded campaign read from its own page",
          done: false,
        },
      ],
    };
  }
  return {
    to: "paid",
    items: [{ label: "A live payment", done: false }],
  };
}
