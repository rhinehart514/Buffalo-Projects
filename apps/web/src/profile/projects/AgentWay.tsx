"use client";

import styles from "./AgentWay.module.css";
import { WantChips } from "./Wants";

import { agentLine } from "@/builders/agentLine";
import type { Want } from "@/builders/wants";
import { CopyButton } from "@/components/common/CopyButton";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Bot, Github } from "@/icons";
import { PROJECTS_PATH } from "@/lib/pagePaths";

const GITHUB_IMPORT = `/api/auth/github?redirect=${encodeURIComponent(`${PROJECTS_PATH}?add=github`)}`;

/**
 * Under the first question, the same on the door and on an empty Projects:
 * what you want from Buffalo, then the line to hand your agent (carrying
 * those wants), where its link goes, and GitHub.
 */
export function AgentWay({
  wants,
  onWants,
  onPaste,
}: {
  wants: readonly Want[];
  onWants: (wants: Want[]) => void;
  /** Opens the sheet where the link the agent hands back is pasted. */
  onPaste: () => void;
}) {
  const line = agentLine(wants);
  return (
    <>
      <WantChips wants={wants} onWants={onWants} />
      <section className={styles["agent"]} aria-labelledby="agent-way">
        <div className={styles["head"]}>
          <h2 id="agent-way" className={styles["title"]}>
            <Bot aria-hidden="true" />
            Or hand this to your agent
          </h2>
          <p className={styles["note"]}>
            Claude, ChatGPT or any agent finds what you’re working on and hands
            back one link to open here.
          </p>
        </div>
        <div className={styles["line"]}>
          <p className={styles["text"]}>{line}</p>
          <CopyButton text={line} label="Copy" variant="secondary" />
        </div>
        <div className={styles["foot"]}>
          <Button variant="link" size="sm" onClick={onPaste}>
            Paste the link it gives you
          </Button>
          <ButtonLink href={GITHUB_IMPORT} variant="ghost" size="sm">
            <Github aria-hidden="true" />
            Or import from GitHub
          </ButtonLink>
        </div>
      </section>
    </>
  );
}
