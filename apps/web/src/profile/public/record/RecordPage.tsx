import type { ReactNode } from "react";

import styles from "./Record.module.css";
import { whenWords, type RecordView } from "./recordView";
import {
  AddParts,
  ReachWord,
  RecordHead,
  Statement,
  type EmptyPart,
  type StatementEdit,
} from "./Statement";
import { WorkList } from "./WorkList";

import {
  DetailEvent,
  DetailFeed,
  DetailPage,
  DetailProperties,
  DetailProperty,
  DetailSection,
} from "@/components/patterns/Detail";
import { BuffaloMark } from "@/components/ui/BuffaloMark";
import { Face } from "@/components/ui/Face";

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

/**
 * One person's page, read as a detail view: their name and one line, the
 * work as rows with a mark and its Stage, then what they are after, their
 * past roles and what people who saw the work said; where they are and who
 * they worked with down the side. The server draws it for visitors; the
 * owner's page draws the same parts with their controls in the same places,
 * so what the owner sees as a visitor is what a visitor gets. A part the
 * owner hasn't filled in is one quiet way to add it, never an empty section.
 */
export function RecordPage({
  view,
  nowMs,
  owner,
  rail,
  actions,
  notice,
  agentHref,
}: {
  view: RecordView;
  nowMs: number;
  owner?: OwnerControls | undefined;
  rail?: ReactNode;
  /** The owner's moves, at the far end of the crumbs. */
  actions?: ReactNode;
  /** One quiet line under the head: what the owner's page is waiting on. */
  notice?: ReactNode;
  /** The same page as data, for any agent: `/b/[handle]/json`. */
  agentHref?: string | undefined;
}) {
  const wants = view.wants;
  const roles = view.roles;
  const afterShort = wants?.statements.find((one) => one.id === "wants");
  const lastActive = whenWords(view.lastActiveAt, nowMs);

  const wantsSection =
    wants && wants.statements.length > 0 ? (
      <DetailSection
        id="record-wants"
        title={owner ? "What I’m after" : "Looking for"}
        aside={
          owner && wants.reach ? (
            <ReachWord
              reach={wants.reach}
              about="What you're after"
              onToggle={owner.toggleWants}
            />
          ) : undefined
        }
      >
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
          owner?.dropOver
            ? "Drop it to show it on your page"
            : view.work.some((row) => row.activity)
              ? "Commits, last 30 days"
              : undefined
        }
      >
        {view.work.length > 0 ? (
          <WorkList
            rows={view.work}
            nowMs={nowMs}
            reachOf={(row) =>
              row.reach ? (
                <ReachWord
                  reach={row.reach}
                  about={row.title}
                  onToggle={
                    owner && row.id.startsWith("made:") && !row.fixed
                      ? () => owner.toggleWork(row.id)
                      : undefined
                  }
                />
              ) : null
            }
          />
        ) : owner ? (
          <p className={styles["quiet"]}>
            Nothing here yet. Show one of your projects, or{" "}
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
            <a href="/app">Change in Projects</a>
          </p>
        ) : null}
      </DetailSection>
    </div>
  );

  const rolesSection =
    roles && roles.statements.length > 0 ? (
      <DetailSection
        id="record-roles"
        title="Past roles"
        aside={
          owner && roles.reach ? (
            <ReachWord
              reach={roles.reach}
              about="Past roles"
              onToggle={owner.toggleRoles}
            />
          ) : undefined
        }
      >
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
      </DetailSection>
    ) : null;

  // What the owner hasn't said yet: one quiet line, never a heading each.
  const empty: EmptyPart[] = owner
    ? [
        ...(wants && wants.statements.length === 0
          ? [
              {
                key: "wants",
                label: "What you’re after",
                edit: owner.wantsEdit,
              },
            ]
          : []),
        ...(roles && roles.statements.length === 0
          ? [{ key: "roles", label: "Past roles", edit: owner.rolesEdit }]
          : []),
      ]
    : [];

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
        actions={actions}
        side={
          <>
            {who}
            {rail}
          </>
        }
      >
        <div className={styles["head"]}>
          <Face
            person={{
              name: view.name,
              initials: view.initials,
              photo: view.avatarUrl,
            }}
            size={56}
          />
          <div className={styles["headText"]}>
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
          </div>
        </div>
        {notice ? <p className={styles["notice"]}>{notice}</p> : null}
        {workSection}
        {wantsSection}
        {rolesSection}
        {witnessedSection}
        <AddParts parts={empty} />
      </DetailPage>
    </div>
  );
}
