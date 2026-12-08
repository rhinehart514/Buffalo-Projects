"use client";

import { useEffect, useState, type FormEvent } from "react";

import {
  changeCompanyFact,
  companyFacts,
  type CompanyFactRow,
} from "./ownerActions";
import { ownerToken } from "./ownerClient";
import styles from "./Record.module.css";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

function failed(text: string) {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}

/**
 * What programs ask about the company, said once for every teammate's agent.
 * An agent's proposal waits here until an owner confirms it; an owner can
 * also write one, as "key: value".
 */
export function CompanyFacts({ projectId }: { projectId: string }) {
  const [rows, setRows] = useState<readonly CompanyFactRow[]>([]);
  const [draft, setDraft] = useState("");
  const [working, setWorking] = useState(false);

  useEffect(() => {
    let live = true;
    void ownerToken()
      .then((token) => companyFacts(token, projectId))
      .then((result) => {
        if (live && result.ok) {
          setRows(result.value);
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [projectId]);

  async function change(
    next: Parameters<typeof changeCompanyFact>[2],
  ): Promise<boolean> {
    setWorking(true);
    const result = await changeCompanyFact(
      await ownerToken(),
      projectId,
      next,
    ).catch(() => ({ ok: false as const, error: "Couldn’t save that." }));
    setWorking(false);
    if (!result.ok) {
      failed(result.error);
      return false;
    }
    setRows(result.value);
    return true;
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.trim() && (await change({ op: "write", text: draft }))) {
      setDraft("");
    }
  }

  const kept = rows.filter((row) => row.state === "kept");
  const proposed = rows.filter((row) => row.state === "proposed");
  return (
    <div className={styles["badge"]}>
      {kept.map((row) => (
        <p key={row.lineId} className={styles["quiet"]}>
          {row.text}
        </p>
      ))}
      {proposed.map((row) => (
        <span key={row.lineId} className={styles["ownerCell"]}>
          <span>{row.text}</span>
          <Button
            size="sm"
            disabled={working}
            onClick={() => void change({ op: "accept", lineId: row.lineId })}
          >
            Confirm
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={working}
            onClick={() => void change({ op: "dismiss", lineId: row.lineId })}
          >
            Not right
          </Button>
        </span>
      ))}
      <form className={styles["ownerCell"]} onSubmit={(e) => void add(e)}>
        <Input
          aria-label="Add a company fact"
          placeholder="place: buffalo-city"
          maxLength={400}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button type="submit" variant="secondary" size="sm" disabled={working}>
          Add
        </Button>
      </form>
      {rows.length === 0 ? (
        <p className={styles["quiet"]}>
          Where you’re based, when you started, team size, what you’ve raised.
          Programs ask; every agent on this project reuses your answer.
        </p>
      ) : null}
    </div>
  );
}
