"use client";

import styles from "./ChatGptSetup.module.css";
import { DocSection } from "./parts";

import { CopyButton } from "@/components/common/CopyButton";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import { chatgptSteps } from "@/profile/public/record/agentClients";

const MCP_URL = `${PUBLIC_SITE_URL}/mcp`;
const PLUGINS = "ChatGPT Plugins";

const PROMPTS = [
  "Find Buffalo jobs that do not require a degree and disclose pay.",
  "Find upcoming Buffalo events where I can meet other builders.",
  "Help me compare Buffalo manufacturing jobs and events for someone getting into the field.",
];

/**
 * /developers#chatgpt, where /chatgpt lands: the steps, from the one list
 * every setup page shares, and three things to ask. The things to ask need no
 * account; ChatGPT opens sign-in when it reaches for the person's own projects.
 */
export function ChatGptSetup() {
  const [open, ...rest] = chatgptSteps();
  const [before, after] = (open ?? "").split(PLUGINS);
  return (
    <DocSection
      id="chatgpt"
      eyebrow="ChatGPT"
      title="Add Buffalo Projects to ChatGPT."
    >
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
            <span className={styles["address"]}>{MCP_URL}</span>
            <CopyButton text={MCP_URL} />
          </div>
        </li>
        {rest.slice(1).map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className={styles["note"]}>
        ChatGPT then reads Buffalo&rsquo;s jobs, events and funding, and your
        own projects once you sign in. Some work and school accounts turn off
        custom servers. If you don&rsquo;t see the option, ask your workspace
        admin.
      </p>
      <h3 className="mt-12 text-read font-medium text-ink">Then try asking</h3>
      <ul className="mt-3 max-w-(--page-measure) list-disc space-y-2 pl-5 text-ink-2">
        {PROMPTS.map((prompt) => (
          <li key={prompt}>“{prompt}”</li>
        ))}
      </ul>
      <p className={styles["note"]}>
        It never applies, registers, or contacts anyone for you. Employers and
        organizers decide who gets in.
      </p>
    </DocSection>
  );
}
