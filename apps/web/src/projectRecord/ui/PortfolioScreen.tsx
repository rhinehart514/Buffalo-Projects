"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { z } from "zod";

import type { PortfolioRowView } from "../contracts";

import { AgentKeys } from "./AgentKeys";
import styles from "./Record.module.css";
import { RecordBar, SearchResults } from "./RecordBar";
import { recordClient, useRecordRead } from "./recordClient";
import { plural, STAGE_WORD } from "./words";
import { Workbench } from "./Workbench";

import { Link } from "@/components/common/Link";
import { Empty } from "@/components/patterns/Empty";
import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";

const createdSchema = z.object({ project: z.object({ id: z.string() }) });

type Show = "active" | "attention" | "all";

function needsYou(row: PortfolioRowView): number {
  return row.state.attention.filter((a) => a.why !== "quiet").length;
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

  const projects = useMemo(
    () => (state.kind === "ready" ? state.data.projects : []),
    [state],
  );
  const rows = useMemo(
    () =>
      projects.filter((row) =>
        show === "all"
          ? true
          : show === "attention"
            ? needsYou(row) > 0
            : row.project.status === "active",
      ),
    [projects, show],
  );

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

  const active = projects.filter((r) => r.project.status === "active");
  const counts = {
    attention: projects.filter((r) => needsYou(r) > 0).length,
    paused: projects.filter((r) => r.project.status === "paused").length,
    archived: projects.filter((r) => r.project.status === "archived").length,
    open: active.reduce(
      (sum, r) => sum + r.state.open.any + r.state.open.claimed,
      0,
    ),
  };
  const byStage = (["paid", "used", "live", "building", "idea"] as const)
    .map((stage) => ({
      stage,
      count: active.filter((r) => r.state.stage === stage).length,
    }))
    .filter((entry) => entry.count > 0)
    .map((entry) => `${entry.count} ${STAGE_WORD[entry.stage]}`)
    .join(" · ");

  return (
    <>
      <RecordBar current="portfolio" query={query} onQuery={setQuery} />
      <div className={styles["wide"]}>
        <header className={styles["wideHead"]}>
          <div>
            <h1 className={styles["wideTitle"]}>Portfolio</h1>
            <p className={styles["wideLede"]}>
              {state.kind === "ready"
                ? `${plural(active.length, "active project")} · ${counts.attention} need someone · ${plural(counts.open, "open item")} · ${byStage || "no stage yet"}`
                : "Reading every project"}
            </p>
          </div>
          <div className={styles["wideActions"]}>
            <SegmentedControl
              className={styles["wideFilter"]}
              label="Which projects"
              options={[
                { value: "active", label: "Active" },
                { value: "attention", label: "Needs someone" },
                { value: "all", label: "All" },
              ]}
              value={show}
              onValueChange={setShow}
            />
            <Button size="sm" onClick={() => setCreating(true)}>
              New project
            </Button>
          </div>
        </header>
        {state.kind === "ready" && state.stale ? (
          <p className={styles["stale"]} role="status">
            {state.stale} Showing what was last read.
          </p>
        ) : null}
        {state.kind === "failed" ? (
          <Empty
            title="The portfolio didn’t load"
            description={state.message}
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void reload()}
              >
                Try again
              </Button>
            }
          />
        ) : query.trim().length >= 2 ? (
          <SearchResults query={query} />
        ) : (
          <Workbench
            rows={rows}
            people={state.kind === "ready" ? state.data.people : {}}
            loading={state.kind === "loading"}
            empty={
              <Empty
                title={
                  show === "attention"
                    ? "Nothing needs anyone"
                    : "No projects yet"
                }
                description={
                  show === "attention"
                    ? "Every open question has an answer and nothing is failing."
                    : "Create one, or connect the Automation Grid to bring every venture in."
                }
              />
            }
          />
        )}
        <p className={styles["hint"]}>
          {state.kind === "ready"
            ? `${rows.length} of ${projects.length} projects, refreshed every 20 seconds. `
            : ""}
          Stage comes from evidence: a repo is Building, a passing check on a
          live site or a deploy is Live, users are Used, a live order is Paid.
          Open a row in place with its arrow.{" "}
          <Link href="/app/today">Back to Today</Link>
        </p>
        <div className={styles["agents"]}>
          <AgentKeys projects={projects.map((row) => row.project)} />
        </div>
      </div>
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
