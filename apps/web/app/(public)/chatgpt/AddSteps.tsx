"use client";

import { useEffect } from "react";

import styles from "./ChatGPT.module.css";

import { CopyButton } from "@/components/common/CopyButton";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import { chatgptSteps } from "@/profile/public/record/agentClients";
import { AGENT_MCP_URL } from "@/projectRecord/connect";
import { useAuthStore } from "@/stores/authStore";

const PUBLIC_MCP_URL = `${PUBLIC_SITE_URL}/mcp`;
const PLUGINS = "ChatGPT Plugins";

/**
 * The ChatGPT steps, from the one list every setup page shares. Signed in,
 * the address is the builder one, which also reaches their own projects;
 * signed out, the public one, with a line pointing builders to theirs.
 */
export function AddSteps() {
  const signedIn = useAuthStore((state) => Boolean(state.user));
  const initialized = useAuthStore((state) => state.initialized);
  const initialize = useAuthStore((state) => state.initialize);
  useEffect(() => {
    if (!initialized) {
      void initialize();
    }
  }, [initialized, initialize]);

  const address = signedIn ? AGENT_MCP_URL : PUBLIC_MCP_URL;
  const [open, ...rest] = chatgptSteps(signedIn);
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
            <code>{address}</code>
            <CopyButton text={address} />
          </div>
        </li>
        {rest.slice(1).map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {signedIn ? (
        <p className={styles["note"]}>
          Your agent then reads Buffalo’s jobs, events and funding, and your own
          projects.
        </p>
      ) : null}
      {signedIn ? null : (
        <p className={styles["note"]}>
          Have projects here? Use <code>{AGENT_MCP_URL}</code> instead and sign
          in when ChatGPT asks. It has the same jobs, events and funding, plus
          your projects.
        </p>
      )}
    </>
  );
}
