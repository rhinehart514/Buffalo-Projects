"use client";

import styles from "./ChatGPT.module.css";

import { CopyButton } from "@/components/common/CopyButton";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import { chatgptSteps } from "@/profile/public/record/agentClients";

const MCP_URL = `${PUBLIC_SITE_URL}/mcp`;
const PLUGINS = "ChatGPT Plugins";

/**
 * The ChatGPT steps, from the one list every setup page shares. Every call
 * needs an account, so everyone signs in; ChatGPT opens it when it connects.
 */
export function AddSteps() {
  const [open, ...rest] = chatgptSteps();
  const [before, after] = (open ?? "").split(PLUGINS);
  return (
    <>
      <ol className={styles["steps"]}>
        <li>
          {before}
          <a
            href="https://chatgpt.com/plugins"
            target="_blank"
            rel="noreferrer"
          >
            {PLUGINS}
          </a>
          {after}
        </li>
        <li>
          {rest[0]}
          <div className={styles["copy"]}>
            <code>{MCP_URL}</code>
            <CopyButton text={MCP_URL} />
          </div>
        </li>
        {rest.slice(1).map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className={styles["note"]}>
        Your agent then reads Buffalo&rsquo;s jobs, events and funding, and your
        own projects.
      </p>
    </>
  );
}
