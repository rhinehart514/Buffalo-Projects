import type { ReactNode } from "react";

import styles from "./Record.module.css";
import { whenWords, type RecordView, type WorkRow } from "./recordView";
import {
  ReachWord,
  RecordHead,
  Statement,
  type StatementEdit,
} from "./Statement";

import {
  DetailEvent,
  DetailFeed,
  DetailPage,
  DetailProperties,
  DetailProperty,
  DetailRow,
  DetailRows,
  DetailSection,
  DetailWord,
} from "@/components/patterns/Detail";
import { BuffaloMark } from "@/components/ui/BuffaloMark";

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

function hostOf(href: string): string {
  return href.replace(/^https?:\/\/(www\.)?/u, "").replace(/\/$/u, "");
}

function firstNameOf(name: string): string {
  return name.trim().split(/\s+/u)[0] || name;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/u).filter(Boolean);
  const letters =
    parts.length > 1
      ? `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`
      : (parts[0]?.slice(0, 2) ?? "");
  return letters.toUpperCase() || "?";
}

/** What else is true of a piece of work, said at the end of its row. */
function workMeta(row: WorkRow, nowMs: number, reach: ReactNode) {
  const when = whenWords(row.standing.at, nowMs);
  return (
    <>
      {row.of ? (
        <span>
          {row.part} {row.of}’s project
        </span>
      ) : row.stage ? (
        <span>{row.stage}</span>
      ) : null}
      <DetailWord tone={row.standing.tone}>
        {row.standing.word}
        {when ? ` ${when}` : ""}
      </DetailWord>
      {reach}
    </>
  );
}

/**
 * One person's page, read as a detail view: what they make and help make,
 * what they are after, their past roles and what people who saw the work
 * said down the middle; where they are and who they worked with down the
 * side. The server draws it for visitors; the owner's page draws the same
 * parts with their controls in the same places, so what the owner sees as a
 * visitor is what a visitor gets.
 */
export function RecordPage({
  view,
  nowMs,
  owner,
  rail,
  agentHref,
}: {
  view: RecordView;
  nowMs: number;
  owner?: OwnerControls | undefined;
  rail?: ReactNode;
  /** The same page as data, for any agent: `/b/[handle]/json`. */
  agentHref?: string | undefined;
}) {
  const wants = view.wants;
  const roles = view.roles;
  const afterShort = wants?.statements.find((one) => one.id === "wants");
  const lastActive = whenWords(view.lastActiveAt, nowMs);

  const wantsSection =
    wants && (owner || wants.statements.length > 0) ? (
      <DetailSection
        id="record-wants"
        title={owner ? "What I’m after" : "Looking for"}
        aside={
          owner && wants.reach && wants.statements.length > 0 ? (
            <ReachWord
              reach={wants.reach}
              about="What you're after"
              onToggle={owner.toggleWants}
            />
          ) : undefined
        }
      >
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
      </DetailSection>
    ) : null;

  // Work always shows, so a new member's page says plainly that nothing is
  // public yet instead of reading as a name on an empty sheet.
  const workSection = (
    <div
      data-part="work"
      className={styles["work"]}
      data-drop={owner?.dropOver ? "over" : undefined}
    >
      <DetailSection
        id="record-work"
        title="Work"
        count={view.work.length || undefined}
        aside={
          owner
            ? owner.dropOver
              ? "Drop it to show it on your page"
              : "Drag from your shelf to add"
            : undefined
        }
      >
        {view.work.length > 0 ? (
          <DetailRows>
            {view.work.map((row) => {
              const toggle =
                owner && row.id.startsWith("made:") && !row.fixed
                  ? () => owner.toggleWork(row.id)
                  : undefined;
              const reach = row.reach ? (
                <ReachWord
                  reach={row.reach}
                  about={row.title}
                  onToggle={toggle}
                />
              ) : null;
              return (
                <DetailRow
                  key={row.id}
                  title={row.title}
                  {...(row.href ? { href: row.href } : {})}
                  meta={workMeta(row, nowMs, reach)}
                >
                  {row.line || row.detail ? (
                    <>
                      {row.line ? (
                        <p className={styles["rowText"]}>{row.line}</p>
                      ) : null}
                      {row.detail ? (
                        <p className={styles["rowText"]}>{row.detail}</p>
                      ) : null}
                    </>
                  ) : null}
                </DetailRow>
              );
            })}
          </DetailRows>
        ) : owner ? (
          <p className={styles["quiet"]}>
            Nothing here yet. Show a project from your shelf, or{" "}
            <a href="/app">add one in Projects</a>.
          </p>
        ) : (
          <p className={styles["quiet"]}>
            Nothing public yet. Work shows here when {firstNameOf(view.name)}{" "}
            publishes it.
          </p>
        )}
        {owner && owner.hiddenProjects > 0 ? (
          <p className={styles["quiet"]}>
            {owner.hiddenProjects === 1
              ? "1 more project isn’t on your page."
              : `${owner.hiddenProjects} more projects aren’t on your page.`}{" "}
            <a href="/app">
              {owner.hiddenProjects === 1
                ? "Change who sees it in Projects"
                : "Change who sees them in Projects"}
            </a>
          </p>
        ) : null}
      </DetailSection>
    </div>
  );

  const rolesSection =
    roles && (owner || roles.statements.length > 0) ? (
      <DetailSection
        id="record-roles"
        title="Past roles"
        aside={
          owner && roles.reach && roles.statements.length > 0 ? (
            <ReachWord
              reach={roles.reach}
              about="Past roles"
              onToggle={owner.toggleRoles}
            />
          ) : undefined
        }
      >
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
      </DetailSection>
    ) : null;

  const witnessedSection =
    view.witnessed.length > 0 ? (
      <DetailSection
        id="record-witnessed"
        title="Witnessed"
        count={view.witnessed.length}
        aside="In their words, not confirmed"
      >
        <DetailFeed>
          {view.witnessed.map((row) => (
            <DetailEvent
              key={row.id}
              mark={initialsOf(row.who)}
              line={
                <>
                  <strong>{row.who}</strong> saw it happen (not confirmed)
                </>
              }
              when={whenWords(row.standing.at, nowMs) ?? undefined}
              quote={row.said}
              note={
                row.reach ? (
                  <ReachWord
                    reach={row.reach}
                    about={row.said}
                    onToggle={
                      owner && !row.held
                        ? () => owner.toggleWork(row.id)
                        : undefined
                    }
                  />
                ) : undefined
              }
            />
          ))}
        </DetailFeed>
      </DetailSection>
    ) : null;

  const who =
    view.links.length > 0 || afterShort || lastActive || agentHref ? (
      <DetailProperties>
        {view.links.map((link) => (
          <DetailProperty key={link.href} label={link.label}>
            <a href={link.href} target="_blank" rel="noopener noreferrer">
              {hostOf(link.href)}
            </a>
          </DetailProperty>
        ))}
        {afterShort ? (
          <DetailProperty label="Looking for">{afterShort.text}</DetailProperty>
        ) : null}
        {lastActive ? (
          <DetailProperty label="Last active">{lastActive}</DetailProperty>
        ) : null}
        {agentHref ? (
          <DetailProperty label="For agents">
            <a href={agentHref} className={styles["agentRead"]}>
              <BuffaloMark size="sm" />
              Any agent can read this page
            </a>
          </DetailProperty>
        ) : null}
      </DetailProperties>
    ) : null;

  return (
    <div className={styles["scope"]}>
      <DetailPage
        trail={[{ label: "Buffalo Projects", href: "/" }, { label: view.name }]}
        side={
          <>
            {who}
            {rail}
          </>
        }
      >
        <RecordHead
          name={view.name}
          oneLiner={view.oneLiner}
          nowMs={nowMs}
          edit={
            owner
              ? { saveName: owner.saveName, oneLiner: owner.oneLinerEdit }
              : undefined
          }
        />
        {workSection}
        {wantsSection}
        {rolesSection}
        {witnessedSection}
      </DetailPage>
    </div>
  );
}
