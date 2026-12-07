"use client";

import type { BriefView, TodayView } from "../contracts";

/**
 * Where each capability puts its panel on the two record screens, so the
 * screens themselves stay one composition. Add one element per capability.
 */
export function ProjectExtras(props: {
  readonly view: BriefView;
  readonly reload: () => Promise<void>;
}) {
  void props;
  return null;
}

export function BoardExtras(props: {
  readonly view: TodayView;
  readonly reload: () => Promise<void>;
}) {
  void props;
  return null;
}
