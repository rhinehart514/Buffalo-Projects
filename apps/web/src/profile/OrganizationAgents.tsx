"use client";

import { useState } from "react";

import t from "./OrganizationTeam.module.css";

import { Link } from "@/components/common/Link";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import { shortDay } from "@/organizationRecord/employerAnswer";
import type { AgentJobs } from "@/organizations/agentPostingContracts";
import type { TeamOnPageCommand } from "@/organizations/teamOnPageContracts";

const DID: Record<AgentJobs["changes"][number]["kind"], string> = {
  posted: "posted",
  changed: "changed",
  reopened: "put back up",
  filled: "marked filled",
  closed: "closed",
  confirmed: "confirmed still open",
};

/**
 * One switch per agent: whether it may post, change and close the jobs here,
 * and what agents changed, each with Undo. Off until a person flips it.
 */
export function OrganizationAgents({
  agentJobs: { agents, changes },
  act,
}: {
  agentJobs: AgentJobs;
  act: (command: TeamOnPageCommand) => Promise<void>;
}) {
  const [working, setWorking] = useState<string | null>(null);
  const send = async (id: string, command: TeamOnPageCommand, done: string) => {
    setWorking(id);
    try {
      await act(command);
      say({ irreversible: true, text: done });
    } catch (failure) {
      say({
        irreversible: true,
        text:
          failure instanceof Error
            ? failure.message
            : "That didn’t save. Try again.",
        keep: true,
      });
    } finally {
      setWorking(null);
    }
  };
  return (
    <>
      <h3 className={t["subTitle"]}>Your agent</h3>
      {agents.length === 0 ? (
        <p className={t["empty"]}>
          Your AI can keep these jobs current for you.{" "}
          <Link href="/agents">Connect it</Link>
        </p>
      ) : (
        <ul className={t["rows"]}>
          {agents.map((agent) => (
            <li key={agent.keyId} className={t["row"]}>
              <div className={t["rowText"]}>
                <span className={t["rowName"]}>
                  Let {agent.name} post, change and close our jobs
                </span>
                <p className={t["rowSource"]}>
                  {agent.mine
                    ? agent.on
                      ? "On. Its changes go live without asking you."
                      : "Off"
                    : "A teammate turned this on."}
                </p>
              </div>
              <div className={t["rowMoves"]}>
                <Switch
                  label={`Let ${agent.name} post, change and close our jobs`}
                  checked={agent.on}
                  disabled={working !== null}
                  onChange={(on) =>
                    void send(
                      agent.keyId,
                      { do: "agent", agent: { keyId: agent.keyId, on } },
                      on
                        ? `${agent.name} can now post, change and close your jobs.`
                        : `${agent.name} can no longer change your jobs.`,
                    )
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      {changes.length > 0 ? (
        <>
          <h3 className={t["subTitle"]}>What your agents changed</h3>
          <ul className={t["rows"]}>
            {changes.map((change) => (
              <li
                key={change.id}
                className={t["row"]}
                data-closed={change.undone ? "" : undefined}
              >
                <div className={t["rowText"]}>
                  <span className={t["rowName"]}>{change.title}</span>
                  <p className={t["rowSource"]}>
                    {change.agentName} {DID[change.kind]} ·{" "}
                    {shortDay(change.at)}
                    {change.undone ? " · undone" : ""}
                  </p>
                </div>
                <div className={t["rowMoves"]}>
                  {change.undone ? null : (
                    <Button
                      variant="move-quiet"
                      size="sm"
                      aria-label={`Undo: ${change.title}, ${DID[change.kind]}`}
                      working={working === change.id ? "Undoing" : undefined}
                      disabled={working !== null}
                      onClick={() =>
                        void send(
                          change.id,
                          { do: "undo", changeId: change.id },
                          `Undone: ${change.title}.`,
                        )
                      }
                    >
                      Undo
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  );
}
