import process from "node:process";
import { z } from "zod";
import console from "node:console";
import { unlinkSync, realpathSync } from "node:fs";
import { readFile, open, writeFile, mkdir, unlink } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { searchEvents } from "../../events/searchRequests.mjs";
import { resolveEventRequest } from "../../events/searchReference.mjs";
import { SourceCache } from "../../events/searchCache.mjs";
import { searchJobs } from "../../jobs/searchRequests.mjs";
import { readApproved } from "../../events/wnyPulse/read.mjs";
import { createAnswers } from "./answers.mjs";
import { PrivateSlack } from "./slack.mjs";
import { RequestRuntime } from "./runtime.mjs";
import { FeedbackJournal } from "./feedback.mjs";
import {
  DEFAULT_ACCESS,
  PILOT_APP,
  PILOT_CHANNEL,
  PILOT_TEAM,
  admitsChannel,
  admitsConversation,
  admitsUser,
  loadAccess,
} from "./access.mjs";
import { join } from "node:path";
const { fetch, AbortSignal, WebSocket, setTimeout, clearTimeout, setInterval } =
  globalThis;
const CHANNEL = PILOT_CHANNEL;
/** Slack message timestamps (“1794246400.955649”) and event ids, as Slack sends them. */
const isTimestamp = (value) => /^\d+\.\d+$/.test(String(value ?? ""));
const isEventId = (value) =>
  /^[\w.:-]{1,128}$/.test(String(value ?? "")) && value != null;
const isText = (value) => z.string().max(4000).safeParse(value).success;

/**
 * Which handler an Events API payload is admitted to, or null. Workspace and
 * app always match; people and conversations follow the access configuration,
 * whose defaults are the private pilot.
 */
export function admission(payload, access = DEFAULT_ACCESS) {
  const event = payload?.event;
  if (
    payload?.team_id !== PILOT_TEAM ||
    payload.api_app_id !== PILOT_APP ||
    !isEventId(payload.event_id) ||
    !event ||
    event.bot_id
  )
    return null;
  switch (event.type) {
    case "app_mention":
      return admitsChannel(access, event.channel) &&
        admitsUser(access, event.user) &&
        !event.subtype &&
        isTimestamp(event.ts)
        ? "request"
        : null;
    case "message":
      return access.directMessages &&
        event.channel_type === "im" &&
        /^D[A-Z0-9]+$/.test(String(event.channel)) &&
        admitsUser(access, event.user) &&
        !event.subtype &&
        isText(event.text) &&
        isTimestamp(event.ts)
        ? "request"
        : null;
    case "app_home_opened":
      return access.home &&
        event.tab === "home" &&
        admitsUser(access, event.user)
        ? "home"
        : null;
    case "team_join":
      return access.welcome &&
        /^[UW][A-Z0-9]{6,}$/.test(String(event.user?.id)) &&
        !event.user.is_bot &&
        !event.user.deleted &&
        event.user.team_id === PILOT_TEAM
        ? "welcome"
        : null;
    case "link_shared":
      return access.unfurl &&
        admitsConversation(access, event.channel) &&
        admitsUser(access, event.user) &&
        isTimestamp(event.message_ts) &&
        Array.isArray(event.links)
        ? "unfurl"
        : null;
    default:
      return null;
  }
}

export const permitted = (payload, access = DEFAULT_ACCESS) =>
  admission(payload, access) === "request";

export async function receive(payload, runtime, access = DEFAULT_ACCESS) {
  switch (admission(payload, access)) {
    case "request":
      return runtime.accept(payload);
    case "home":
      return runtime.home(payload.event.user);
    case "welcome":
      return runtime.welcome(payload);
    case "unfurl":
      return runtime.unfurl(payload);
    default:
      return false;
  }
}

/** `/buffalo <question>`: the same admission, any conversation (replies are private by default). */
export function commandPermitted(command, access = DEFAULT_ACCESS) {
  return Boolean(
    access.slashCommand &&
    command?.team_id === PILOT_TEAM &&
    command.api_app_id === PILOT_APP &&
    command.command === "/buffalo" &&
    admitsUser(access, command.user_id) &&
    isText(command.trigger_id) &&
    isText(command.text) &&
    /^https:\/\/hooks\.slack\.com\//.test(String(command.response_url)) &&
    (access.slashVisibility === "ephemeral" ||
      admitsConversation(access, command.channel_id)),
  );
}

/** Button clicks and modal submissions from admitted people in admitted places. */
export function interactionPermitted(payload, access = DEFAULT_ACCESS) {
  if (
    payload?.team?.id !== PILOT_TEAM ||
    payload.api_app_id !== PILOT_APP ||
    !admitsUser(access, payload.user?.id)
  )
    return false;
  if (payload.type === "view_submission") return true;
  if (payload.type !== "block_actions") return false;
  const container = payload.container || {};
  return container.is_ephemeral
    ? /^https:\/\/hooks\.slack\.com\//.test(String(payload.response_url))
    : admitsConversation(access, container.channel_id);
}

/** One Socket Mode envelope to its admitted handler. Unadmitted input is ignored. */
export async function dispatch(envelope, runtime, access = DEFAULT_ACCESS) {
  if (envelope?.type === "events_api")
    return receive(envelope.payload, runtime, access);
  if (envelope?.type === "slash_commands")
    return commandPermitted(envelope.payload, access)
      ? runtime.acceptCommand(envelope.payload)
      : false;
  if (envelope?.type === "interactive")
    return interactionPermitted(envelope.payload, access)
      ? runtime.act(envelope.payload)
      : false;
  return false;
}

/** Jev orders event candidates when its settings allow it; otherwise events keep source order. */
async function loadJudgment(directory) {
  if (!process.env.BP_SLACK_JEV_CONFIG_FILE) return { mode: "local" };
  try {
    const { createEventJudgment } = await import("./judgment.ts");
    const jev = await createEventJudgment(
      process.env.BP_SLACK_JEV_CONFIG_FILE,
      directory,
    );
    return jev ? { judge: jev.judge, mode: "jev-ranking" } : { mode: "local" };
  } catch {
    console.error(
      "Semantic matching configuration unavailable; using source order.",
    );
    return { mode: "local" };
  }
}

/** The model reader, when its settings file turns it on; otherwise the local parsers read requests. */
async function loadReader(directory, cache) {
  if (!process.env.BP_SLACK_MODEL_CONFIG_FILE) return { mode: "local" };
  try {
    const { createUnderstanding } = await import("./understanding.mjs");
    const understanding = await createUnderstanding(
      process.env.BP_SLACK_MODEL_CONFIG_FILE,
      directory,
      {
        pulseRows: async () => (await cache.get("pulse-v2", readApproved)).rows,
      },
    );
    return understanding
      ? { understand: understanding.understand, mode: understanding.model }
      : { mode: "local" };
  } catch {
    console.error(
      "Model reader configuration unavailable; using local parsing.",
    );
    return { mode: "local" };
  }
}

async function start() {
  if (
    !process.env.BP_SLACK_BOT_TOKEN_FILE ||
    !process.env.BP_SLACK_APP_TOKEN_FILE ||
    !process.env.BP_SLACK_STATE_DIR
  )
    throw new Error("Missing private token file or local state directory");
  const bot = (
    await readFile(process.env.BP_SLACK_BOT_TOKEN_FILE, "utf8")
  ).trim();
  const app = (
    await readFile(process.env.BP_SLACK_APP_TOKEN_FILE, "utf8")
  ).trim();
  const directory = process.env.BP_SLACK_STATE_DIR;
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const lockPath = join(directory, "listener.lock");
  try {
    const pid = Number(await readFile(lockPath, "utf8"));
    if (!Number.isInteger(pid) || pid <= 0) throw new Error("Invalid lock");
    let live = true;
    try {
      process.kill(pid, 0);
    } catch (error) {
      if (error.code === "ESRCH") live = false;
      else throw error;
    }
    if (live) throw new Error("Listener already active");
    await unlink(lockPath);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const lock = await open(lockPath, "wx", 0o600);
  await lock.writeFile(String(process.pid));
  await lock.close();
  process.once("exit", () => {
    try {
      unlinkSync(lockPath);
    } catch {
      /* Own lock only. */
    }
  });
  process.once("SIGINT", () => process.exit(0));
  process.once("SIGTERM", () => process.exit(0));
  let { access, error: accessError } = await loadAccess(
    process.env.BP_SLACK_ACCESS_CONFIG_FILE,
  );
  if (accessError)
    console.error(
      "Access configuration invalid; using the private pilot only.",
    );
  // A config edit takes effect within a minute; an invalid file means pilot only.
  setInterval(async () => {
    const next = await loadAccess(process.env.BP_SLACK_ACCESS_CONFIG_FILE);
    if (next.error && !accessError)
      console.error(
        "Access configuration invalid; using the private pilot only.",
      );
    accessError = next.error;
    access = next.access;
  }, 60000).unref();
  const currentAccess = () => access;
  const slack = new PrivateSlack(bot, fetch, currentAccess);
  await slack.scope();
  const feedback = await new FeedbackJournal(directory).init();
  const cache = new SourceCache(process.env.BP_SLACK_CACHE_DIR);
  const { judge, mode: judgment } = await loadJudgment(directory);
  const { understand, mode: reader } = await loadReader(directory, cache);
  const runtime = new RequestRuntime(directory, slack, {
    access: currentAccess,
    feedback,
    ...createAnswers({ cache, judge }),
    understand,
    resolve: (text, now, previous, options = {}) =>
      resolveEventRequest(text, now, previous, { cache, ...options }),
  });
  await runtime.init();
  const warm = () => {
    searchEvents("events this week", new Date(), undefined, { cache }).catch(
      () => {},
    );
    if (access.home) searchJobs({ limit: 5 }, { cache }).catch(() => {});
  };
  warm();
  setInterval(warm, 300000).unref();
  const health = async (status) =>
    writeFile(
      join(directory, "health.json"),
      JSON.stringify({
        status,
        pid: process.pid,
        at: new Date().toISOString(),
        channel: CHANNEL,
        pending: runtime.pending,
        judgment,
        reader,
        access: {
          channels: access.channels.length,
          directMessages: access.directMessages,
          slashCommand: access.slashCommand,
          allMembers: access.allMembers,
          welcome: access.welcome,
          home: access.home,
          unfurl: access.unfurl,
          feedback: access.feedback,
          valid: !accessError,
        },
      }),
      { mode: 0o600 },
    );
  for (;;) {
    try {
      await health("connecting");
      const response = await fetch(
        "https://slack.com/api/apps.connections.open",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${app}` },
          signal: AbortSignal.timeout(12000),
        },
      );
      const result = await response.json();
      if (!response.ok || !result.ok)
        throw new Error("Socket authentication failed");
      await new Promise((resolve, reject) => {
        const socket = new WebSocket(result.url);
        // Periodic rotation also repairs silently dead connections after sleep/network changes.
        const rotation = setTimeout(() => socket.close(), 300000);
        socket.addEventListener("open", () => {
          health("connected").catch(() => socket.close());
          console.log("Private event listener connected.");
        });
        socket.addEventListener("close", () => {
          clearTimeout(rotation);
          resolve();
        });
        socket.addEventListener("error", () => {
          clearTimeout(rotation);
          socket.close();
          reject(new Error("Socket failed"));
        });
        let admission = Promise.resolve();
        socket.addEventListener("message", (message) => {
          let envelope;
          try {
            envelope = JSON.parse(String(message.data));
          } catch {
            return;
          }
          if (envelope.type === "disconnect") {
            socket.close();
            return;
          }
          admission = admission
            .then(async () => {
              await dispatch(envelope, runtime, access);
              if (envelope.envelope_id && socket.readyState === WebSocket.OPEN)
                socket.send(
                  JSON.stringify({ envelope_id: envelope.envelope_id }),
                );
              await health("connected");
            })
            .catch(() => {
              socket.close();
            });
        });
      });
    } catch {
      console.error("Private event socket unavailable; retrying.");
    }
    await health("reconnecting");
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
}

if (
  process.argv[1] &&
  process.argv[1] !== "-" &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
)
  start().catch(() => {
    console.error(
      "Event bot could not start. Check credentials and local state lock.",
    );
    process.exitCode = 1;
  });
