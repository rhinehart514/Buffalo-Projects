import type { Metadata } from "next";
import Image from "next/image";

import styles from "./ChatGPT.module.css";
import { publicPage } from "./publicPage";

import { CopyButton } from "@/components/common/CopyButton";
import {
  DetailHead,
  DetailPage,
  DetailSection,
} from "@/components/patterns/Detail";
import { serializeJsonLd, webPageJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";

const SITE_URL = PUBLIC_SITE_URL;
const SERVER_URL = `${SITE_URL}/mcp`;
const DESCRIPTION =
  "Add Buffalo Projects to ChatGPT and ask for current Buffalo and Western New York jobs and events, with links to the original postings.";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: "Add Buffalo Projects to ChatGPT" },
  description: DESCRIPTION,
  path: publicPage.path,
});

const PROMPTS = [
  "Find Buffalo jobs that do not require a degree and disclose pay.",
  "Find upcoming Buffalo events where I can meet other builders.",
  "Help me compare Buffalo manufacturing jobs and events for someone getting into the field.",
];

export default function ChatGPTPage() {
  const structuredData = webPageJsonLd({
    url: `${SITE_URL}/chatgpt`,
    name: "Add Buffalo Projects to ChatGPT",
    description: DESCRIPTION,
  });
  return (
    <DetailPage
      trail={[{ label: "Buffalo Projects", href: "/" }, { label: "ChatGPT" }]}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <article>
        <div className={styles["brand"]}>
          <Image
            src="/brand/buffalo-projects-rocket.svg"
            alt=""
            width={72}
            height={77}
            priority
          />
          <p className="eyebrow">Buffalo Projects for ChatGPT</p>
        </div>
        <DetailHead
          title="Ask ChatGPT what’s open in Buffalo."
          lede="Find current jobs and events across Buffalo and Western New York without leaving ChatGPT. Results link to the original posting. It’s free and needs no Buffalo Projects account."
        />

        <DetailSection id="add-steps" title="Add it in about a minute">
          <ol className={styles["steps"]}>
            <li>
              Open{" "}
              <a
                href="https://chatgpt.com/plugins"
                target="_blank"
                rel="noreferrer"
              >
                ChatGPT Plugins
              </a>
              , select <strong>+</strong>, then{" "}
              <strong>Add custom MCP server</strong>.
            </li>
            <li>
              Name it <strong>Buffalo Projects</strong> and paste this server
              URL:
              <div className={styles["copy"]}>
                <code>{SERVER_URL}</code>
                <CopyButton text={SERVER_URL} />
              </div>
            </li>
            <li>Leave authentication off. It reads public listings only.</li>
            <li>
              Confirm the warning, then select{" "}
              <strong>Create as a plugin</strong>.
            </li>
            <li>
              Start a new chat, type <strong>@</strong>, and choose{" "}
              <strong>Buffalo Projects</strong>.
            </li>
          </ol>
          <p className={styles["note"]}>
            Some work and school accounts turn off custom servers. If you don’t
            see the option, ask your workspace admin.
          </p>
        </DetailSection>

        <DetailSection id="try-prompts" title="Then try asking">
          <ul className={styles["prompts"]}>
            {PROMPTS.map((prompt) => (
              <li key={prompt}>“{prompt}”</li>
            ))}
          </ul>
          <p className={styles["note"]}>
            Buffalo Projects only reads public jobs and events. It never
            applies, registers, or contacts anyone for you. Employers and
            organizers decide who gets in.
          </p>
        </DetailSection>
      </article>
    </DetailPage>
  );
}
