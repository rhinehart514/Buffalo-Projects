import process from "node:process";
import console from "node:console";
import {
  mkdir,
  copyFile,
  chmod,
  readFile,
  writeFile,
  rename,
  rm,
} from "node:fs/promises";
import { dirname, join } from "node:path";
import { homedir } from "node:os";
import { execFileSync } from "node:child_process";
import { buildSlackService } from "./build.mjs";
import { DEFAULT_ACCESS } from "./access.mjs";
import { summarizeFeedback } from "./feedback.mjs";
import { PrivateSlack } from "./slack.mjs";

const label = "com.buffaloprojects.slack-events";
const base = join(
  homedir(),
  "Library/Application Support/Buffalo Projects/SlackEvents",
);
const config = join(homedir(), ".config/buffalo-projects/slack-events");
const logs = join(homedir(), "Library/Logs/buffalo-projects");
const plist = join(homedir(), "Library/LaunchAgents", label + ".plist");
const domain = `gui/${process.getuid()}`;
const launch = (...args) =>
  execFileSync("/bin/launchctl", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
const command = process.argv[2];
try {
  if (command === "install") {
    if (
      !process.env.BP_SLACK_BOT_TOKEN_FILE ||
      !process.env.BP_SLACK_APP_TOKEN_FILE
    )
      throw new Error("Supply the two existing private credential file paths");
    for (const path of [base, config, logs, dirname(plist)])
      await mkdir(path, { recursive: true, mode: 0o700 });
    for (const [name, source] of [
      ["bot-token", process.env.BP_SLACK_BOT_TOKEN_FILE],
      ["app-token", process.env.BP_SLACK_APP_TOKEN_FILE],
    ]) {
      const destination = join(config, name);
      if (source !== destination) await copyFile(source, destination);
      await chmod(destination, 0o600);
    }
    const app = join(base, "app"),
      staging = join(base, `app-next-${process.pid}`),
      backup = join(base, "app-previous");
    await mkdir(staging, { recursive: true, mode: 0o700 });
    await buildSlackService(join(staging, "bot.mjs"));
    execFileSync(process.execPath, ["--check", join(staging, "bot.mjs")]);
    const judgmentConfig = join(config, "judgment.json");
    try {
      await writeFile(
        judgmentConfig,
        JSON.stringify(
          {
            enabled: false,
            allowCriteriaProcessing: false,
            dailyCalls: 0,
            allowedSourceIds: [],
            keyFile: "",
          },
          null,
          2,
        ),
        { mode: 0o600, flag: "wx" },
      );
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
    // Wider admission is an explicit edit of this file; it starts as the private pilot.
    const accessConfig = join(config, "access.json");
    try {
      await writeFile(accessConfig, JSON.stringify(DEFAULT_ACCESS, null, 2), {
        mode: 0o600,
        flag: "wx",
      });
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
    // The model reader starts off; turning it on is an explicit edit of this file.
    const modelConfig = join(config, "understanding.json");
    try {
      await writeFile(
        modelConfig,
        JSON.stringify(
          {
            enabled: false,
            model: "claude-haiku-5-5",
            dailyCalls: 0,
            keyFile: join(config, "anthropic-key"),
          },
          null,
          2,
        ),
        { mode: 0o600, flag: "wx" },
      );
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
    const specification = {
      Label: label,
      ProgramArguments: [process.execPath, join(app, "bot.mjs")],
      WorkingDirectory: app,
      RunAtLoad: true,
      KeepAlive: true,
      ThrottleInterval: 15,
      ProcessType: "Background",
      EnvironmentVariables: {
        BP_SLACK_BOT_TOKEN_FILE: join(config, "bot-token"),
        BP_SLACK_APP_TOKEN_FILE: join(config, "app-token"),
        BP_SLACK_STATE_DIR: join(base, "state"),
        BP_SLACK_CACHE_DIR: join(base, "cache"),
        BP_SLACK_JEV_CONFIG_FILE: judgmentConfig,
        BP_SLACK_ACCESS_CONFIG_FILE: accessConfig,
        BP_SLACK_MODEL_CONFIG_FILE: modelConfig,
      },
      StandardOutPath: join(logs, "slack-events.log"),
      StandardErrorPath: join(logs, "slack-events-error.log"),
    };
    const state = join(base, "state");
    await mkdir(state, { recursive: true, mode: 0o700 });
    if (process.env.BP_SLACK_LEGACY_EVENT_STATE) {
      try {
        const ids = (
          await readFile(process.env.BP_SLACK_LEGACY_EVENT_STATE, "utf8")
        )
          .trim()
          .split("\n")
          .filter(Boolean);
        await writeFile(
          join(state, "requests.json"),
          JSON.stringify(
            ids.map((id) => ({ id, status: "done", at: Date.now() })),
          ),
          { flag: "wx", mode: 0o600 },
        );
      } catch (error) {
        if (error.code !== "EEXIST" && error.code !== "ENOENT") throw error;
      }
    }
    const jsonPath = join(base, "launch-agent.json");
    await writeFile(jsonPath, JSON.stringify(specification), { mode: 0o600 });
    execFileSync("/usr/bin/plutil", [
      "-convert",
      "xml1",
      "-o",
      plist,
      jsonPath,
    ]);
    await chmod(plist, 0o600);
    // Cleanup can fail without interrupting the still-running application.
    await rm(backup, { recursive: true, force: true });
    try {
      launch("bootout", `${domain}/${label}`);
    } catch {
      /* First install has no loaded service. */
    }
    let hadPrevious = false;
    try {
      await rename(app, backup);
      hadPrevious = true;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    await rename(staging, app);
    // launchd can refuse a bootstrap for a few seconds after bootout; retry briefly.
    const bootstrap = () => {
      for (let attempt = 1; ; attempt++)
        try {
          return launch("bootstrap", domain, plist);
        } catch (error) {
          if (attempt >= 6) throw error;
          execFileSync("/bin/sleep", ["2"]);
        }
    };
    try {
      bootstrap();
    } catch (error) {
      await rm(app, { recursive: true, force: true });
      if (hadPrevious) {
        await rename(backup, app);
        bootstrap();
      }
      throw error;
    }
    console.log(
      "Installed private Slack event service. Use status to verify connection.",
    );
  } else if (command === "status") {
    const health = JSON.parse(
      await readFile(join(base, "state/health.json"), "utf8"),
    );
    let running = true;
    try {
      process.kill(health.pid, 0);
    } catch {
      running = false;
    }
    console.log(JSON.stringify({ ...health, running }, null, 2));
  } else if (command === "stop") {
    launch("bootout", `${domain}/${label}`);
    console.log("Private Slack event service stopped.");
  } else if (command === "start") {
    launch("bootstrap", domain, plist);
    console.log("Private Slack event service started.");
  } else if (command === "restart") {
    launch("kickstart", "-k", `${domain}/${label}`);
    console.log("Private Slack event service restarted.");
  } else if (command === "feedback") {
    let items = [];
    try {
      items = JSON.parse(
        await readFile(join(base, "state/feedback.json"), "utf8"),
      );
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    console.log(summarizeFeedback(items));
  } else if (command === "channels") {
    // Read-only: auth.test and conversations.list. No history, no writes.
    const token = (
      await readFile(
        process.env.BP_SLACK_BOT_TOKEN_FILE || join(config, "bot-token"),
        "utf8",
      )
    ).trim();
    const slack = new PrivateSlack(token);
    const auth = await slack.identity();
    if (auth.scopes)
      console.log(`Granted bot scopes: ${auth.scopes.join(", ")}`);
    let channels;
    try {
      channels = await slack.listPublicChannels();
    } catch (error) {
      if (error.slack === "missing_scope")
        throw new Error(
          `The installed token lacks the ${error.needed || "channels:read"} scope. Apply manifest.json, then reinstall the app to the workspace.`,
        );
      throw error;
    }
    channels.sort((a, b) => (b.num_members || 0) - (a.num_members || 0));
    const rows = channels.map((channel) => [
      "#" + channel.name,
      String(channel.num_members ?? "?"),
      new Date(channel.created * 1000).toISOString().slice(0, 10),
      (channel.purpose?.value || channel.topic?.value || "")
        .replace(/\s+/g, " ")
        .slice(0, 80),
    ]);
    const widths = [0, 1, 2].map((index) =>
      Math.max(
        ["Channel", "Members", "Created"][index].length,
        ...rows.map((row) => row[index].length),
      ),
    );
    const line = (row) =>
      [
        row[0].padEnd(widths[0]),
        row[1].padStart(widths[1]),
        row[2].padEnd(widths[2]),
        row[3],
      ].join("  ");
    console.log(line(["Channel", "Members", "Created", "Purpose"]));
    for (const row of rows) console.log(line(row));
    console.log(`${rows.length} active public channels.`);
  } else
    throw new Error(
      "Usage: node service.mjs install|status|stop|start|restart|feedback|channels",
    );
} catch (error) {
  console.error(
    command === "install"
      ? `Service installation did not complete (${error.code || error.name}). Check local configuration and launchd status.`
      : error.message,
  );
  process.exitCode = 1;
}
