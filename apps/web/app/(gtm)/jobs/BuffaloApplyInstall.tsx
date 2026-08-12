"use client";

import { useState } from "react";

import { Badge, Button, Icon, MaterialLayer } from "@/components/ui";

const REPOSITORY = "github:rhinehart514/buffalo-projects-tools";

export const CODEX_INSTALL_COMMAND =
  "codex mcp add buffalo -- npx -y " + REPOSITORY;
export const CLAUDE_INSTALL_COMMAND =
  "claude mcp add --scope user buffalo -- npx -y " + REPOSITORY;
export const STARTER_PROMPT =
  "Use Buffalo to find my best five jobs and handle each application. If you cannot access my resume, ask me for it once. Stop for my approval before final submission.";

const CLAUDE_DESKTOP_DOWNLOAD =
  "https://github.com/rhinehart514/buffalo-projects-tools/releases/latest/download/buffalo-apply.mcpb";
const RELEASES_URL =
  "https://github.com/rhinehart514/buffalo-projects-tools/releases/latest";

type CopyTarget = "codex" | "claude" | "prompt";

const COPY_LABELS: Record<CopyTarget, string> = {
  codex: "Codex install",
  claude: "Claude Code install",
  prompt: "Starter prompt",
};

function CommandRow({
  label,
  command,
  target,
  copiedTarget,
  onCopy,
}: {
  label: string;
  command: string;
  target: CopyTarget;
  copiedTarget: CopyTarget | null;
  onCopy: (target: CopyTarget, value: string) => Promise<void>;
}) {
  const copied = copiedTarget === target;

  return (
    <div className="grid gap-3 border-t border-border py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary">
          {label}
        </p>
        <code
          className={`mt-2 block overflow-x-auto whitespace-pre-wrap pb-1 font-mono text-[11px] leading-5 text-foreground-secondary sm:text-[12px] ${
            target === "prompt"
              ? "break-words"
              : "break-all sm:whitespace-nowrap sm:break-normal"
          }`}
        >
          {command}
        </code>
      </div>
      <Button
        type="button"
        variant="secondary"
        size="md"
        leftIcon={<Icon name={copied ? "check" : "copy"} />}
        onClick={() => void onCopy(target, command)}
        className="justify-start sm:justify-center"
      >
        {copied ? "Copied" : "Copy command"}
      </Button>
    </div>
  );
}

export function BuffaloApplyInstall() {
  const [copiedTarget, setCopiedTarget] = useState<CopyTarget | null>(null);
  const [copyError, setCopyError] = useState(false);

  async function copy(target: CopyTarget, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTarget(target);
      setCopyError(false);
    } catch {
      const copyField = document.createElement("textarea");
      copyField.value = value;
      copyField.setAttribute("readonly", "");
      copyField.style.position = "fixed";
      copyField.style.opacity = "0";
      document.body.append(copyField);
      copyField.select();
      const copied = document.execCommand("copy");
      copyField.remove();
      setCopiedTarget(copied ? target : null);
      setCopyError(!copied);
    }
  }

  return (
    <section
      id="buffalo-apply"
      aria-labelledby="buffalo-apply-title"
      className="mx-auto w-full max-w-[1320px] scroll-mt-6 px-5 pb-5 sm:px-8 sm:pb-8"
    >
      <MaterialLayer tone="strong" className="border-x-0">
        <div className="grid gap-7 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-[minmax(0,0.72fr)_minmax(460px,1fr)] lg:gap-12 lg:px-8 lg:py-9">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge logo="mcp" variant="info" appearance="outline" size="sm">
                Free MCP
              </Badge>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-blue-300">
                Buffalo Apply v2
              </span>
            </div>
            <h2
              id="buffalo-apply-title"
              className="mt-3 max-w-[560px] text-[28px] font-semibold leading-[1.02] tracking-[-0.035em] text-foreground sm:text-[34px]"
            >
              Stop working through this board one listing at a time.
            </h2>
            <p className="mt-4 max-w-[590px] text-[13px] leading-6 text-foreground-secondary sm:text-[14px]">
              Give your agent your resume once. It can rank fitting openings,
              prepare evidence-backed materials, remember non-sensitive answers,
              and keep an application ledger. It stops for logins, CAPTCHAs,
              consent, and your approval before final submission.
            </p>

            <div className="mt-6 border-t border-border pt-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary">
                Claude Desktop · downloadable installer
              </p>
              <Button
                asChild
                variant="primary"
                size="lg"
                rightIcon={<Icon name="arrow-right" />}
                className="mt-3 w-full sm:w-fit sm:min-w-[260px] sm:justify-between"
              >
                <a href={CLAUDE_DESKTOP_DOWNLOAD}>Download Buffalo Apply</a>
              </Button>
              <p className="mt-3 text-[11px] leading-5 text-foreground-tertiary">
                Open Claude Desktop → Settings → Extensions → Advanced settings
                → Install Extension, then choose the downloaded{" "}
                <code>.mcpb</code> file.
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2 text-[11px] leading-5 text-foreground-tertiary">
              <Badge variant="secondary" appearance="ghost" size="sm">
                No account
              </Badge>
              <Badge variant="secondary" appearance="ghost" size="sm">
                Open source
              </Badge>
              <a
                href={RELEASES_URL}
                className="focus-blue text-foreground underline decoration-border underline-offset-4 hover:text-blue-300 hover:decoration-blue-300"
              >
                Inspect the release
              </a>
            </div>
          </div>

          <div aria-label="Install commands">
            <CommandRow
              label="Codex + ChatGPT desktop"
              command={CODEX_INSTALL_COMMAND}
              target="codex"
              copiedTarget={copiedTarget}
              onCopy={copy}
            />
            <CommandRow
              label="Claude Code"
              command={CLAUDE_INSTALL_COMMAND}
              target="claude"
              copiedTarget={copiedTarget}
              onCopy={copy}
            />
            <CommandRow
              label="Then paste this"
              command={STARTER_PROMPT}
              target="prompt"
              copiedTarget={copiedTarget}
              onCopy={copy}
            />
            <p
              role="status"
              aria-live="polite"
              className="min-h-5 pt-1 text-[11px] leading-5 text-foreground-tertiary"
            >
              {copyError
                ? "Clipboard access failed. Select the command above and copy it manually."
                : copiedTarget
                  ? COPY_LABELS[copiedTarget] + " copied."
                  : "Install, restart your AI app, then paste the starter prompt."}
            </p>
            <p className="mt-3 border-t border-border pt-4 text-[11px] leading-5 text-foreground-tertiary">
              ChatGPT web does not load local MCP configuration. OpenAI requires
              a hosted HTTPS plugin there; use ChatGPT desktop or Codex for this
              local, resume-private release.
            </p>
          </div>
        </div>
      </MaterialLayer>
    </section>
  );
}
