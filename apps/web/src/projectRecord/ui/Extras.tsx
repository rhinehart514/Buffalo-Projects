"use client";

import type { BriefView, TodayView } from "../contracts";

import { WhatMoved } from "./Outcomes";
import { ProjectPipelines } from "./Pipeline";
import { OutsideTheTeam } from "./Proof";
import { BoardFixes, FixedElsewhere, Nightly } from "./Recipes";
import { SignalWake } from "./SignalWake";

/**
 * Where each capability puts its panel on the two record screens, so the
 * screens themselves stay one composition. Add one element per capability.
 */
export function ProjectExtras(props: {
  readonly view: BriefView;
  readonly reload: () => Promise<void>;
}) {
  return (
    <>
      <FixedElsewhere
        projectId={props.view.project.id}
        people={props.view.people}
        reload={props.reload}
      />
      <Nightly projectId={props.view.project.id} reload={props.reload} />
      <WhatMoved view={props.view} reload={props.reload} />
      <ProjectPipelines view={props.view} reload={props.reload} />
      <OutsideTheTeam view={props.view} reload={props.reload} />
    </>
  );
}

export function BoardExtras(props: {
  readonly view: TodayView;
  readonly reload: () => Promise<void>;
}) {
  return (
    <>
      <SignalWake reload={props.reload} />
      <BoardFixes people={props.view.people} reload={props.reload} />
    </>
  );
}
