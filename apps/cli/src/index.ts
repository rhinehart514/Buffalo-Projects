import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseOptions, positional, type CliOptions } from "./cliOptions.js";
import { authCommand, configCommand, loginCommand } from "./authCommands.js";
import {
  addEvidence,
  addMilestone,
  initProject,
  lintProject,
  logWork,
  newFromExample,
} from "./localCommands.js";
import {
  contextCommand,
  hooksCommand,
  logSessionCommand,
  recallCommand,
} from "./recordCommands.js";
import { exportCommand, recordCommand, scanCommand } from "./scanCommands.js";
import {
  captureProject,
  ciProject,
  diffProject,
  examplesCommand,
  previewProject,
  pullProject,
  pushProject,
  statusProject,
} from "./syncCommands.js";
import {
  CliActionError,
  hostedActionError,
  notConnectedError,
  ok,
  printJson,
  printUsageError,
  usage,
} from "./cliOutput.js";
import {
  configPath,
  loginBaseUrl,
  readAuthToken,
  readConfig,
  writeConfig,
} from "./cliWorkspace.js";
// ── The self-loop: memory (read) + session capture (write) ──────────────
//
// The same record that fills from your work is your agent's memory of you.
// `buffalo context` injects it at session start (read); `buffalo log-session`
// captures the session's commits at session end (write). `buffalo hooks install`
// wires both into Claude Code so the loop turns with zero manual steps.

// ── buffalo targets ──────────────────────────────────────────────────────
//
// Surface the Buffalo events/grants/programs a builder's record routes them
// toward — read-only. Authed: the hosted matcher derives context from the
// builder's own record. Zero-record path: pass --tags / --event to match
// without a token (the same query params the hosted endpoint accepts).
//
// The "qualify"/gap shown is the TARGET's OWN stated bar, quoted from the
// corpus — never a judgment of the builder's work. Targets whose status reads
// as over are labelled past, never surfaced as open.

interface HostedTarget {
  name: string;
  host: string;
  when: string;
  status: string;
  temporal: "upcoming" | "past" | "rolling" | "unknown";
  sourceUrl: string;
  id: string;
}

interface HostedTargetMatch {
  target: HostedTarget;
  qualifies: boolean;
  gap: string | null;
}

function targetWhenLabel(target: HostedTarget): string {
  // Surface the verbatim cadence/deadline, and flag an over-status as past so
  // a closed round is never read as actionable.
  return target.temporal === "past"
    ? `${target.when} (past — ${target.status})`
    : target.when;
}

async function targetsCommand(options: CliOptions): Promise<number> {
  const config = await readConfig();
  const token = await readAuthToken(config);
  const baseUrl = loginBaseUrl(options, config);
  const host = baseUrl.replace(/\/+$/g, "");

  const tags = options.tags
    ?.split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  const hasZeroRecordInput = Boolean(
    (tags && tags.length > 0) || options.event,
  );

  // Authed reads the builder's own record; the zero-record path (--tags /
  // --event) works without a token. With neither, fall back to the standard
  // not-connected guidance.
  if (!token && !hasZeroRecordInput) {
    throw notConnectedError(baseUrl);
  }

  const query = new URLSearchParams();
  if (!token) {
    if (options.event) {
      query.set("eventId", options.event);
    }
    if (tags && tags.length > 0) {
      query.set("tags", tags.join(","));
    }
  }
  const qs = query.toString();
  const requestUrl = `${host}/api/opportunities${qs ? `?${qs}` : ""}`;

  const response = await fetch(requestUrl, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw hostedActionError(
      response,
      "match opportunities for you",
      baseUrl,
      detail || undefined,
    );
  }

  const data = (await response.json()) as { matches?: HostedTargetMatch[] };
  const matches = data.matches ?? [];

  if (options.json) {
    printJson({ ok: true, aimedTargetId: config.aimedTargetId, matches });
    return 0;
  }

  if (matches.length === 0) {
    ok("no matching Buffalo targets yet", [
      hasZeroRecordInput
        ? "try different --tags, or connect with buffalo login to match from your record"
        : 'log more work so your record can route you: buffalo log "what you shipped"',
    ]);
    return 0;
  }

  ok(`${matches.length} Buffalo target(s) for you`);
  for (const match of matches) {
    const t = match.target;
    const status = match.qualifies
      ? "qualify"
      : match.gap
        ? `gap: ${match.gap}`
        : "see eligibility";
    console.log(`    ${t.name} — ${t.host}`);
    console.log(`      when: ${targetWhenLabel(t)}`);
    console.log(`      ${status}`);
  }
  return 0;
}

// ── buffalo aim ──────────────────────────────────────────────────────────
//
// Record which target the builder is building toward, kept in local CLI
// config (mirrors token / syncBaseUrl). Light by design — hosted persistence
// of aims is a future step.

async function aimCommand(
  targetId: string | undefined,
  options: CliOptions,
): Promise<number> {
  const trimmed = targetId?.trim();
  if (!trimmed) {
    printUsageError(
      options,
      "Missing target id. Try: buffalo aim <targetId> (see `buffalo targets`).",
    );
    return 1;
  }

  const config = await readConfig();
  await writeConfig({ ...config, aimedTargetId: trimmed });

  const result = {
    ok: true,
    changed: true,
    aimedTargetId: trimmed,
    path: configPath(),
  };

  if (options.json) {
    printJson(result);
  } else {
    ok(`aiming at ${trimmed}`, [
      "stored locally — see your matches with buffalo targets",
    ]);
  }
  return 0;
}

export async function run(argv = process.argv.slice(2)): Promise<number> {
  const options = parseOptions(argv);
  const args = positional(argv);
  const [command, subcommand, ...rest] = args;

  if (!command || command === "help" || command === "-h") {
    console.log(usage());
    return 0;
  }

  try {
    if (command === "init") {
      return await initProject(options);
    }

    if (command === "new") {
      return await newFromExample(options);
    }

    if (command === "login") {
      return await loginCommand(options);
    }

    if (command === "auth" || command === "whoami") {
      return await authCommand(options);
    }

    if (command === "config") {
      return await configCommand(
        [subcommand, ...rest].filter((value): value is string =>
          Boolean(value),
        ),
        options,
      );
    }

    if (command === "lint") {
      return await lintProject(subcommand, options);
    }

    if (command === "status") {
      return await statusProject(options);
    }

    if (command === "capture") {
      return await captureProject(options);
    }

    if (command === "examples") {
      return await examplesCommand(subcommand, options);
    }

    if (command === "diff") {
      return await diffProject(options);
    }

    if (command === "preview") {
      return await previewProject(options);
    }

    if (command === "push") {
      return await pushProject(options);
    }

    if (command === "pull") {
      return await pullProject(options);
    }

    if (command === "ci") {
      return await ciProject(options);
    }

    if (command === "add" && subcommand === "evidence") {
      return await addEvidence(rest[0], options);
    }

    if (command === "add" && subcommand === "milestone") {
      return await addMilestone(rest.join(" "), options);
    }

    if (command === "log") {
      return await logWork([subcommand, ...rest].join(" "), options);
    }

    if (command === "record") {
      return await recordCommand(options);
    }

    if (command === "context") {
      return await contextCommand(options);
    }

    if (command === "recall") {
      return await recallCommand([subcommand, ...rest].join(" "), options);
    }

    if (command === "log-session") {
      return await logSessionCommand(options);
    }

    if (command === "hooks") {
      return await hooksCommand(subcommand, options);
    }

    if (command === "export") {
      return await exportCommand(subcommand, options);
    }

    if (command === "scan") {
      return await scanCommand(options);
    }

    if (command === "targets") {
      return await targetsCommand(options);
    }

    if (command === "aim") {
      return await aimCommand(subcommand, options);
    }

    printUsageError(options);
    return 1;
  } catch (error) {
    // A typed CLI error already carries a human next action — emit it as clean
    // structured JSON (never a raw, double-encoded API body) or a two-line
    // message in text mode.
    if (error instanceof CliActionError) {
      if (options.json) {
        const output: {
          ok: false;
          error: string;
          next?: string;
          status?: number;
          baseUrl?: string;
        } = {
          ok: false,
          error: error.message,
        };
        if (error.next) output.next = error.next;
        if (error.status) output.status = error.status;
        if (error.baseUrl) output.baseUrl = error.baseUrl;
        printJson(output);
      } else {
        console.error(error.message);
        if (error.next) {
          console.error(error.next);
        }
      }
      return 1;
    }

    const message = error instanceof Error ? error.message : "Unknown error";

    if (options.json) {
      printJson({ ok: false, error: message });
    } else {
      console.error(message);
    }

    return 1;
  }
}

// Run when invoked as a bin. A raw `import.meta.url === file://argv[1]` check
// breaks under a global/npx symlink (argv[1] is the symlink, import.meta.url is
// the resolved target), so compare real paths.
function invokedAsBin(): boolean {
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }
  try {
    return realpathSync(entry) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
}

if (invokedAsBin()) {
  process.exitCode = await run();
}
