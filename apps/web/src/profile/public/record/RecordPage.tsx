import type { ReactNode } from "react";

import styles from "./Record.module.css";
import type { RecordView } from "./recordView";
import {
  EditableName,
  ReachWord,
  Statement,
  type StatementEdit,
} from "./Statement";
import { WitnessTable, WorkTable } from "./WorkTables";

/** What the owner can do on their page. Absent for a visitor. */
export interface OwnerControls {
  readonly saveName: (value: string) => Promise<void>;
  readonly oneLinerEdit: StatementEdit;
  readonly wantsEdit: StatementEdit;
  readonly toggleWants: () => void;
  readonly rolesEdit: StatementEdit;
  readonly toggleRoles: () => void;
  /** Take a Grid project off the page, or put it back. */
  readonly toggleWork: (statementId: string) => void;
  /** A shelf project is held over Work. */
  readonly dropOver: boolean;
  readonly hiddenProjects: number;
}

/** An empty part of the owner's own page: a line that opens its editor. */
function Prompt({
  text,
  nowMs,
  edit,
}: {
  text: string;
  nowMs: number;
  edit: StatementEdit;
}) {
  return (
    <Statement
      statement={{
        id: "prompt",
        text,
        signer: { verb: "Said by", who: "you", at: null },
      }}
      prompt
      nowMs={nowMs}
      edit={edit}
    />
  );
}

/**
 * One person's page. The server draws it for visitors; the owner's page
 * draws the same parts with their controls, so what the owner sees as a
 * visitor is what a visitor gets.
 */
export function RecordPage({
  view,
  nowMs,
  owner,
  rail,
}: {
  view: RecordView;
  nowMs: number;
  owner?: OwnerControls | undefined;
  rail?: ReactNode;
}) {
  const wants = view.wants;
  const roles = view.roles;

  const wantsPlate =
    wants && (owner || wants.statements.length > 0) ? (
      <section
        className={styles["plate"]}
        data-part="wants"
        aria-labelledby="record-wants"
      >
        <div className={styles["plateHead"]}>
          <h2 className={styles["plateTitle"]} id="record-wants">
            {owner ? "What I’m after" : "Looking for"}
          </h2>
          {owner && wants.reach && wants.statements.length > 0 ? (
            <ReachWord
              reach={wants.reach}
              about="What you're after"
              onToggle={owner.toggleWants}
            />
          ) : null}
        </div>
        {wants.statements.length > 0 ? (
          <ul className={styles["statements"]}>
            {wants.statements.map((statement) => (
              <li key={statement.id}>
                <Statement
                  statement={statement}
                  nowMs={nowMs}
                  plateReach
                  edit={owner?.wantsEdit}
                />
              </li>
            ))}
          </ul>
        ) : owner ? (
          <Prompt
            text="Say what you’re after: a job, clients, a collaborator, money to start. Add your rate and where you work if you like."
            nowMs={nowMs}
            edit={owner.wantsEdit}
          />
        ) : null}
      </section>
    ) : null;

  // A lone table has the whole row, so a long one is set as two side by side.
  const alone =
    view.witnessed.length === 0 &&
    !(wants && (owner || wants.statements.length > 0)) &&
    !(roles && (owner || roles.statements.length > 0));

  const workPlate =
    owner || view.work.length > 0 ? (
      <section
        className={styles["plate"]}
        data-part="work"
        aria-labelledby="record-work"
        data-drop={owner?.dropOver ? "over" : undefined}
      >
        <div className={styles["plateHead"]}>
          <h2 className={styles["plateTitle"]} id="record-work">
            Work
          </h2>
          {owner ? (
            <p className={styles["plateNote"]}>
              {owner.dropOver
                ? "Drop it to show it on your page"
                : "Drag from your shelf to add"}
            </p>
          ) : view.work.length > 0 ? (
            <p className={styles["plateNote"]}>
              {view.work.length === 1
                ? "1 thing"
                : `${view.work.length} things`}
            </p>
          ) : null}
        </div>
        {view.work.length > 0 ? (
          <div
            className={styles["halves"]}
            data-split={alone && view.work.length >= 6 ? "" : undefined}
          >
            {(alone && view.work.length >= 6
              ? [
                  view.work.slice(0, Math.ceil(view.work.length / 2)),
                  view.work.slice(Math.ceil(view.work.length / 2)),
                ]
              : [view.work]
            ).map((rows) => (
              <WorkTable
                key={rows[0]?.id}
                rows={rows}
                nowMs={nowMs}
                onToggle={owner?.toggleWork}
              />
            ))}
          </div>
        ) : owner ? (
          <p className={styles["quiet"]}>
            Nothing here yet. Show a project from your shelf, or{" "}
            <a href="/app">add one in Projects</a>.
          </p>
        ) : null}
        {owner && owner.hiddenProjects > 0 ? (
          <p className={styles["quiet"]}>
            {owner.hiddenProjects === 1
              ? "1 more project is only yours."
              : `${owner.hiddenProjects} more projects are only yours.`}{" "}
            <a href="/app">
              {owner.hiddenProjects === 1
                ? "Change who sees it in Projects"
                : "Change who sees them in Projects"}
            </a>
          </p>
        ) : null}
      </section>
    ) : null;

  const witnessedPlate =
    view.witnessed.length > 0 ? (
      <section
        className={styles["plate"]}
        data-part="witnessed"
        aria-labelledby="record-witnessed"
      >
        <div className={styles["plateHead"]}>
          <h2 className={styles["plateTitle"]} id="record-witnessed">
            Witnessed
          </h2>
          <p className={styles["plateNote"]}>In their words, not confirmed</p>
        </div>
        <WitnessTable
          rows={view.witnessed}
          nowMs={nowMs}
          onToggle={owner?.toggleWork}
        />
      </section>
    ) : null;

  const rolesPlate =
    roles && (owner || roles.statements.length > 0) ? (
      <section
        className={styles["plate"]}
        data-part="roles"
        aria-labelledby="record-roles"
      >
        <div className={styles["plateHead"]}>
          <h2 className={styles["plateTitle"]} id="record-roles">
            Past roles
          </h2>
          {owner && roles.reach && roles.statements.length > 0 ? (
            <ReachWord
              reach={roles.reach}
              about="Past roles"
              onToggle={owner.toggleRoles}
            />
          ) : null}
        </div>
        {roles.statements.length > 0 ? (
          <ul className={styles["statements"]}>
            {roles.statements.map((statement) => (
              <li key={statement.id}>
                <Statement
                  statement={statement}
                  nowMs={nowMs}
                  plateReach
                  edit={owner?.rolesEdit}
                />
              </li>
            ))}
          </ul>
        ) : owner ? (
          <Prompt
            text="Paste your resume, or a few lines about work you’ve done. Each role you name shows here, in your words."
            nowMs={nowMs}
            edit={owner.rolesEdit}
          />
        ) : null}
      </section>
    ) : null;

  return (
    <div className={styles["page"]} data-rail={rail ? "" : undefined}>
      <div className={styles["main"]}>
        <header className={styles["head"]}>
          <div className={styles["face"]} aria-hidden="true">
            {view.avatarUrl ? (
              // A remote picture the person chose; next/image would need its host allowed.
              <img src={view.avatarUrl} alt="" />
            ) : (
              view.initials
            )}
          </div>
          <div className={styles["who"]}>
            <EditableName
              name={view.name}
              edit={owner ? { onSave: owner.saveName } : undefined}
            />
            {view.oneLiner ? (
              <Statement
                statement={view.oneLiner}
                nowMs={nowMs}
                about="Your one-liner"
                lead
                edit={owner?.oneLinerEdit}
              />
            ) : owner ? (
              <Statement
                statement={{
                  id: "one-liner",
                  text: "Add one line about what you make or are working toward",
                  signer: { verb: "Said by", who: "you", at: null },
                }}
                prompt
                lead
                nowMs={nowMs}
                edit={owner.oneLinerEdit}
              />
            ) : null}
          </div>
        </header>
        <div
          className={styles["columns"]}
          data-about={wantsPlate || rolesPlate ? "" : undefined}
          data-seen={witnessedPlate ? "" : undefined}
        >
          {wantsPlate || rolesPlate ? (
            <div className={styles["about"]}>
              {wantsPlate}
              {rolesPlate}
            </div>
          ) : null}
          {workPlate}
          {witnessedPlate}
        </div>
      </div>
      {rail ? (
        <aside className={styles["rail"]} aria-label="Beside the page">
          {rail}
        </aside>
      ) : null}
    </div>
  );
}
