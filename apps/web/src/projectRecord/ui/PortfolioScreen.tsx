"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { z } from "zod";

import type { PortfolioRowView } from "../contracts";

import { AgentKeys } from "./AgentKeys";
import styles from "./Record.module.css";
import { RecordBar, SearchResults } from "./RecordBar";
import { recordClient, useRecordRead } from "./recordClient";
import { ago, kindWord, plural, STAGE_WORD } from "./words";

import { Link } from "@/components/common/Link";
import {
  DetailHead,
  DetailPage,
  DetailProperties,
  DetailProperty,
  DetailSection,
} from "@/components/patterns/Detail";
import { Empty } from "@/components/patterns/Empty";
import {
  Grid,
  type GridColumn,
  type GridRow,
} from "@/components/patterns/Grid";
import {
  Peek,
  PeekAction,
  PeekFacts,
  PeekSection,
} from "@/components/patterns/Peek";
import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatusWord } from "@/components/ui/StatusWord";

const createdSchema = z.object({ project: z.object({ id: z.string() }) });

type Column =
  | "name"
  | "stage"
  | "needs"
  | "agentWork"
  | "failing"
  | "agents"
  | "moved"
  | "status";
type Show = "active" | "attention" | "all";

const COLUMNS: readonly GridColumn<Column>[] = [
  {
    key: "name",
    header: "Project",
    width: "fill",
    sortable: true,
    phone: "title",
  },
  { key: "stage", header: "Stage", width: "sm", sortable: true, phone: "side" },
  {
    key: "needs",
    header: "Needs you",
    width: "xs",
    numeric: true,
    sortable: true,
    sortFirst: "desc",
    phone: "meta",
  },
  {
    key: "agentWork",
    header: "Open work",
    width: "xs",
    numeric: true,
    sortable: true,
    sortFirst: "desc",
    hideBelow: "md",
    phone: "hide",
  },
  {
    key: "failing",
    header: "Failing",
    width: "xs",
    numeric: true,
    sortable: true,
    sortFirst: "desc",
    phone: "meta",
  },
  {
    key: "agents",
    header: "Agents today",
    width: "xs",
    numeric: true,
    sortable: true,
    sortFirst: "desc",
    hideBelow: "lg",
    phone: "hide",
  },
  {
    key: "moved",
    header: "Last moved",
    width: "sm",
    sortable: true,
    sortFirst: "desc",
    phone: "meta",
  },
  {
    key: "status",
    header: "Status",
    width: "sm",
    sortable: true,
    hideBelow: "md",
    phone: "hide",
  },
];

const STAGE_RANK = { idea: 0, building: 1, live: 2, used: 3, paid: 4 } as const;

function needsYou(row: PortfolioRowView): number {
  return row.state.attention.filter((a) => a.why !== "quiet").length;
}

function gridRow(row: PortfolioRowView, now: number): GridRow<Column> {
  const needs = needsYou(row);
  return {
    id: row.project.id,
    label: row.project.name,
    href: `/app/p/${row.project.id}`,
    cells: {
      name: row.project.line
        ? `${row.project.name} · ${row.project.line}`
        : row.project.name,
      stage: STAGE_WORD[row.state.stage],
      needs: needs || "",
      agentWork: row.state.open.any + row.state.open.claimed || "",
      failing: row.state.failingChecks.length ? (
        <StatusWord status="failed">
          {row.state.failingChecks.length}
        </StatusWord>
      ) : (
        ""
      ),
      agents: row.state.activeAgents.length || "",
      moved: row.state.quiet ? (
        <StatusWord status="idle">
          Quiet {ago(row.state.lastMovementAt, now)}
        </StatusWord>
      ) : (
        ago(row.state.lastMovementAt, now)
      ),
      status:
        row.project.status === "active"
          ? "Active"
          : row.project.status === "paused"
            ? "Paused"
            : "Archived",
    },
    sort: {
      name: row.project.name.toLowerCase(),
      stage: STAGE_RANK[row.state.stage],
      needs,
      agentWork: row.state.open.any + row.state.open.claimed,
      failing: row.state.failingChecks.length,
      agents: row.state.activeAgents.length,
      moved: row.state.lastMovementAt,
      status: row.project.status,
    },
  };
}

/** What a row opens beside the grid: where the project stands, from its brief. */
async function peekProject(href: string) {
  const projectId = href.split("/").pop() ?? "";
  const brief = await recordClient.brief(projectId);
  const asks = brief.openLoops.filter((loop) => loop.needs === "person");
  const work = brief.openLoops.filter((loop) => loop.needs === "any");
  return (
    <Peek
      title={brief.project.name}
      subtitle={brief.project.line || undefined}
      action={
        <PeekAction>
          <ButtonLink href={href} size="sm">
            Open project
          </ButtonLink>
        </PeekAction>
      }
    >
      <PeekFacts
        facts={[
          { label: "Stage", value: STAGE_WORD[brief.state.stage] },
          { label: "Last moved", value: ago(brief.state.lastMovementAt) },
          {
            label: "Sources",
            value:
              brief.sources.map((s) => s.label).join(", ") || "None attached",
            unstated: brief.sources.length === 0,
          },
          {
            label: "Owners",
            value: brief.project.memberIds
              .filter((uid) => brief.project.members[uid] === "owner")
              .map((uid) => brief.people[uid]?.name ?? "Someone")
              .join(", "),
          },
        ]}
      />
      {asks.length ? (
        <PeekSection title={`Needs a person (${asks.length})`}>
          <ul className={styles["list"]}>
            {asks.slice(0, 5).map((loop) => (
              <li key={loop.id} className={styles["item"]}>
                <span className={styles["itemName"]}>{loop.title}</span>
                <span className={styles["itemMeta"]}>{ago(loop.openedAt)}</span>
              </li>
            ))}
          </ul>
        </PeekSection>
      ) : null}
      {work.length ? (
        <PeekSection title={`Open work (${work.length})`}>
          <ul className={styles["list"]}>
            {work.slice(0, 5).map((loop) => (
              <li key={loop.id} className={styles["item"]}>
                <span className={styles["itemName"]}>{loop.title}</span>
                <span className={styles["itemMeta"]}>
                  {loop.state === "claimed" ? "taken" : "open"}
                </span>
              </li>
            ))}
          </ul>
        </PeekSection>
      ) : null}
      <PeekSection title="Latest">
        <ul className={styles["list"]}>
          {brief.recent
            .filter((e) => !["loop", "focus"].includes(e.kind))
            .slice(0, 6)
            .map((event) => (
              <li key={event.id} className={styles["item"]}>
                <span className={styles["itemName"]}>
                  {kindWord(event.kind)}: {event.title}
                </span>
                <span className={styles["itemMeta"]}>
                  {ago(event.recordedAt)}
                </span>
              </li>
            ))}
        </ul>
      </PeekSection>
    </Peek>
  );
}

function NewProject({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [line, setLine] = useState("");
  const [working, setWorking] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      return;
    }
    setWorking(true);
    try {
      const response = await recordClient.create(name.trim(), line.trim());
      const id =
        createdSchema.safeParse(await response.json()).data?.project.id ?? null;
      say({ text: `${name.trim()} is on the record`, irreversible: true });
      onClose();
      if (id) {
        router.push(`/app/p/${id}`);
      }
    } catch (error) {
      say({
        text: error instanceof Error ? error.message : "Couldn’t create it.",
        look: "toast",
        tone: "failed",
        irreversible: true,
      });
      setWorking(false);
    }
  }
  return (
    <Sheet title="New project" locked={working} onClose={onClose}>
      <form
        className={sheet["composer"]}
        onSubmit={(event) => void submit(event)}
      >
        <div className={sheet["body"]}>
          <Field.Root>
            <Field.Label>Name</Field.Label>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={120}
              autoFocus
            />
          </Field.Root>
          <Field.Root>
            <Field.Label>One line</Field.Label>
            <Input
              value={line}
              onChange={(event) => setLine(event.target.value)}
              maxLength={240}
            />
            <Field.Description>
              What it is, in a sentence. Private until you choose otherwise.
            </Field.Description>
          </Field.Root>
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>
            Attach its repo, site or device on its page next.
          </p>
          <Button
            type="submit"
            status={working ? "pending" : "idle"}
            working="Creating"
            disabled={!name.trim()}
          >
            Create
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

export function PortfolioScreen() {
  const { state, reload } = useRecordRead(recordClient.portfolio, "portfolio");
  const [query, setQuery] = useState("");
  const [show, setShow] = useState<Show>("active");
  const [creating, setCreating] = useState(false);
  const now = Date.now();

  const rows = useMemo(() => {
    if (state.kind !== "ready") {
      return [];
    }
    return state.data.projects
      .filter((row) =>
        show === "all"
          ? true
          : show === "attention"
            ? needsYou(row) > 0
            : row.project.status === "active",
      )
      .map((row) => gridRow(row, now));
    // `now` moves every render; the rows only need the read and the filter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, show]);

  if (state.kind === "closed") {
    return (
      <Empty
        variant="gated"
        title="The new project record isn’t on for this account yet"
        description="Your projects are where they always were."
        action={{ label: "Open Projects", href: "/app" }}
      />
    );
  }

  const projects = state.kind === "ready" ? state.data.projects : [];
  const counts = {
    active: projects.filter((r) => r.project.status === "active").length,
    attention: projects.filter((r) => needsYou(r) > 0).length,
    paused: projects.filter((r) => r.project.status === "paused").length,
    archived: projects.filter((r) => r.project.status === "archived").length,
  };
  const byStage = (["paid", "used", "live", "building", "idea"] as const).map(
    (stage) => ({
      stage,
      count: projects.filter(
        (r) => r.project.status === "active" && r.state.stage === stage,
      ).length,
    }),
  );

  return (
    <>
      <RecordBar current="portfolio" query={query} onQuery={setQuery} />
      <DetailPage
        trail={[{ label: "Portfolio" }]}
        actions={
          <Button size="sm" onClick={() => setCreating(true)}>
            New project
          </Button>
        }
        side={
          <>
            <DetailProperties title="By stage">
              {byStage.map((entry) => (
                <DetailProperty
                  key={entry.stage}
                  label={STAGE_WORD[entry.stage]}
                >
                  {entry.count || "None"}
                </DetailProperty>
              ))}
            </DetailProperties>
            <AgentKeys projects={projects.map((row) => row.project)} />
          </>
        }
      >
        <DetailHead
          title="Portfolio"
          lede={
            state.kind === "ready"
              ? `${plural(counts.active, "active project")} · ${counts.attention} need someone · ${counts.paused} paused · ${counts.archived} archived`
              : "Reading every project"
          }
        />
        {state.kind === "ready" && state.stale ? (
          <p className={styles["stale"]} role="status">
            {state.stale} Showing what was last read.
          </p>
        ) : null}
        {query.trim().length >= 2 ? (
          <SearchResults query={query} />
        ) : (
          <DetailSection
            id="projects"
            title="Projects"
            count={rows.length}
            aside={
              <SegmentedControl
                label="Which projects"
                options={[
                  { value: "active", label: "Active" },
                  { value: "attention", label: "Needs someone" },
                  { value: "all", label: "All" },
                ]}
                value={show}
                onValueChange={setShow}
              />
            }
          >
            <Grid
              label="Projects"
              columns={COLUMNS}
              rows={rows}
              state={
                state.kind === "loading"
                  ? { kind: "loading", rows: 8 }
                  : state.kind === "failed"
                    ? {
                        kind: "error",
                        title: "The portfolio didn’t load",
                        description: state.message,
                        retry: () => void reload(),
                      }
                    : { kind: "ready" }
              }
              empty={
                show === "attention"
                  ? {
                      title: "Nothing needs anyone",
                      description:
                        "Every open question has an answer and nothing is failing.",
                    }
                  : {
                      title: "No projects yet",
                      description:
                        "Create one, or connect the Automation Grid to bring every venture in.",
                    }
              }
              peek={peekProject}
              summary={
                state.kind === "ready"
                  ? `${rows.length} of ${projects.length} projects · refreshed every 20 seconds`
                  : undefined
              }
            />
          </DetailSection>
        )}
        <p className={styles["hint"]}>
          Stage comes from evidence: a repo is Building, a deploy or a device
          reporting is Live, users are Used, a live order is Paid.{" "}
          <Link href="/app/today">Back to Today</Link>
        </p>
      </DetailPage>
      {creating ? (
        <NewProject
          onClose={() => {
            setCreating(false);
            void reload();
          }}
        />
      ) : null}
    </>
  );
}
