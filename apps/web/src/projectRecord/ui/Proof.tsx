"use client";

// People outside the team, in one quiet place: what anyone can verify about
// this project without asking, what that leaves out, and asking for help with
// what only someone outside can unblock.

import {
  proofPreviewSchema,
  recordAskDraftedSchema,
  STAGE_WORD,
  type ProofPreview,
  type RecordAskDrafted,
} from "@buffalo/schema";
import { useState } from "react";

import type { BriefView } from "../contracts";

import { Fold } from "./Fold";
import styles from "./Proof.module.css";
import { useRecordRead } from "./recordClient";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/Select";
import { Globe, Lock } from "@/icons";
import { authorizedRequest } from "@/lib/http/clientRequest";

const WITHHELD_WORD: Readonly<
  Record<ProofPreview["withheld"][number]["reason"], (n: number) => string>
> = {
  "private-source": (n) => `${n} from sources you keep private`,
  simulated: (n) => `${n} simulated ${n === 1 ? "check" : "checks"}`,
  unpublished: (n) => `${n} nobody published`,
};

async function preview(projectId: string): Promise<ProofPreview> {
  const response = await authorizedRequest(
    `/api/projects/${encodeURIComponent(projectId)}/proof/preview`,
    { cache: "no-store" },
  );
  return proofPreviewSchema.parse(await response.json());
}

async function draftAsk(
  projectId: string,
  loopId: string,
  reach: string,
): Promise<RecordAskDrafted> {
  const response = await authorizedRequest(
    `/api/projects/${encodeURIComponent(projectId)}/asks`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(reach ? { loopId, reach } : { loopId }),
    },
  );
  return recordAskDraftedSchema.parse(await response.json());
}

function ProofLine({ projectId }: { projectId: string }) {
  const read = useRecordRead(
    () => preview(projectId),
    `proof:${projectId}`,
    120_000,
  );
  const [open, setOpen] = useState(false);
  if (read.state.kind === "failed" || read.state.kind === "closed") {
    return (
      <div className={styles["part"]}>
        <p className={styles["meta"]}>
          Couldn’t read what outsiders can verify. {read.state.message}
        </p>
      </div>
    );
  }
  if (read.state.kind !== "ready") {
    return null;
  }
  const view = read.state.data;
  const { statement, hash } = view.proof;
  const evidence = statement.evidence;
  const behind =
    view.recordStage !== statement.stage
      ? `Your record says ${STAGE_WORD[view.recordStage]}; what outsiders can check supports ${STAGE_WORD[statement.stage]}.`
      : null;
  return (
    <div className={styles["part"]}>
      <p className={styles["line"]}>
        <span className={styles["lead"]}>
          {view.shown ? "Anyone can verify" : "Would show"}
        </span>
        {evidence.length
          ? ` ${STAGE_WORD[statement.stage]} from ${evidence.length} ${evidence.length === 1 ? "piece" : "pieces"} of evidence`
          : ": nothing yet. No source counts publicly and nothing is published."}
        <span className={styles["meta"]}>{` · ${hash.slice(0, 8)}`}</span>
      </p>
      {view.hiddenBecause ? (
        <p className={styles["meta"]}>{view.hiddenBecause}</p>
      ) : null}
      {behind ? <p className={styles["meta"]}>{behind}</p> : null}
      {view.withheld.length ? (
        <p className={styles["meta"]}>
          Left out:{" "}
          {view.withheld
            .map((row) => WITHHELD_WORD[row.reason](row.count))
            .join(" · ")}
        </p>
      ) : null}
      {evidence.length ? (
        <Button
          size="xs"
          variant="ghost"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Hide the evidence" : "See the evidence"}
        </Button>
      ) : null}
      {open ? (
        <ul className={styles["evidence"]}>
          {evidence.slice(0, 12).map((item) => (
            <li key={item.id} className={styles["item"]}>
              <span>{item.title}</span>
              <span className={styles["meta"]}>
                {item.source ? item.source.label : "you published it"}
                {` · ${item.at.slice(0, 10)}`}
              </span>
              {item.recheck.url ? (
                <a
                  className={styles["recheck"]}
                  href={item.recheck.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Check it
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {view.shown ? (
        <a
          className={styles["recheck"]}
          href={`/api/projects/${encodeURIComponent(projectId)}/proof`}
          target="_blank"
          rel="noreferrer"
        >
          Open the proof
        </a>
      ) : null}
    </div>
  );
}

function AskForHelp({
  view,
  reload,
}: {
  view: BriefView;
  reload: () => Promise<void>;
}) {
  const items = view.openLoops.filter(
    (loop) =>
      !loop.run &&
      (loop.kind === "task" ||
        loop.kind === "question" ||
        loop.kind === "finding"),
  );
  const [loopId, setLoopId] = useState("");
  const [reach, setReach] = useState("");
  const [busy, setBusy] = useState(false);
  const [drafted, setDrafted] = useState<RecordAskDrafted | null>(null);
  if (!items.length) {
    return null;
  }
  const chosen = items.some((loop) => loop.id === loopId) ? loopId : "";
  return (
    <div className={styles["part"]}>
      <p className={styles["line"]}>
        <span className={styles["lead"]}>Need someone outside?</span>
        <span className={styles["meta"]}>
          {" "}
          Draft an ask from the item. You publish it from the project’s page.
        </span>
      </p>
      <form
        className={styles["ask"]}
        onSubmit={(event) => {
          event.preventDefault();
          if (!chosen) {
            return;
          }
          setBusy(true);
          void draftAsk(view.project.id, chosen, reach.trim())
            .then(async (result) => {
              setDrafted(result);
              setReach("");
              say({ text: "Ask drafted", irreversible: true });
              await reload();
            })
            .catch((error: Error) =>
              say({
                text: error.message || "That didn’t go through.",
                look: "toast",
                tone: "failed",
                irreversible: true,
              }),
            )
            .finally(() => setBusy(false));
        }}
      >
        <NativeSelect
          aria-label="What only someone outside can unblock"
          value={chosen}
          onChange={(event) => setLoopId(event.target.value)}
        >
          <option value="">Pick the blocked item…</option>
          {items.map((loop) => (
            <option key={loop.id} value={loop.id}>
              {loop.title.slice(0, 90)}
            </option>
          ))}
        </NativeSelect>
        <Input
          aria-label="Who you hope to reach"
          placeholder="Who could help?"
          value={reach}
          onChange={(event) => setReach(event.target.value)}
        />
        <Button type="submit" size="sm" disabled={!chosen || busy}>
          Ask for help
        </Button>
      </form>
      {drafted ? (
        <p className={styles["meta"]} role="status">
          {drafted.publication === "draft"
            ? "Drafted: "
            : drafted.publication === "published"
              ? "Already published: "
              : "Withdrawn: "}
          {drafted.title}.{" "}
          <a className={styles["recheck"]} href={drafted.publishAt}>
            {drafted.publication === "draft"
              ? "Read it over and publish it"
              : "Open the project’s page"}
          </a>
        </p>
      ) : null}
    </div>
  );
}

/** What outsiders can verify, and asking them for help. */
export function OutsideTheTeam({
  view,
  reload,
}: {
  view: BriefView;
  reload: () => Promise<void>;
}) {
  return (
    <Fold
      id="outside"
      title="Outside the team"
      icon={
        view.project.visibility === "public" ? (
          <Globe size={16} />
        ) : (
          <Lock size={16} />
        )
      }
      badge={{
        text: view.project.visibility === "public" ? "Public" : "Private",
        tone: "muted",
      }}
    >
      <ProofLine projectId={view.project.id} />
      <AskForHelp view={view} reload={reload} />
    </Fold>
  );
}
